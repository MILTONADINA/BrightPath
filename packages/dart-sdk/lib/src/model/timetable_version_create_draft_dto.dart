//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_version_create_draft_dto.g.dart';

/// TimetableVersionCreateDraftDto
///
/// Properties:
/// * [intentId]
/// * [name]
/// * [periodId] - terms.id of the academic period
@BuiltValue()
abstract class TimetableVersionCreateDraftDto
    implements
        Built<
          TimetableVersionCreateDraftDto,
          TimetableVersionCreateDraftDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'name')
  String get name;

  /// terms.id of the academic period
  @BuiltValueField(wireName: r'period_id')
  String get periodId;

  TimetableVersionCreateDraftDto._();

  factory TimetableVersionCreateDraftDto([
    void updates(TimetableVersionCreateDraftDtoBuilder b),
  ]) = _$TimetableVersionCreateDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableVersionCreateDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableVersionCreateDraftDto> get serializer =>
      _$TimetableVersionCreateDraftDtoSerializer();
}

class _$TimetableVersionCreateDraftDtoSerializer
    implements PrimitiveSerializer<TimetableVersionCreateDraftDto> {
  @override
  final Iterable<Type> types = const [
    TimetableVersionCreateDraftDto,
    _$TimetableVersionCreateDraftDto,
  ];

  @override
  final String wireName = r'TimetableVersionCreateDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableVersionCreateDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'period_id';
    yield serializers.serialize(
      object.periodId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableVersionCreateDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required TimetableVersionCreateDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'period_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.periodId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableVersionCreateDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableVersionCreateDraftDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
