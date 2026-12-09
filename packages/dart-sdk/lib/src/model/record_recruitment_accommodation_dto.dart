//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_recruitment_accommodation_dto.g.dart';

/// RecordRecruitmentAccommodationDto
///
/// Properties:
/// * [intentId] - Client intent id; a replay returns the same accommodation record.
/// * [note] - The accommodation requested or agreed.
@BuiltValue()
abstract class RecordRecruitmentAccommodationDto
    implements
        Built<
          RecordRecruitmentAccommodationDto,
          RecordRecruitmentAccommodationDtoBuilder
        > {
  /// Client intent id; a replay returns the same accommodation record.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The accommodation requested or agreed.
  @BuiltValueField(wireName: r'note')
  String get note;

  RecordRecruitmentAccommodationDto._();

  factory RecordRecruitmentAccommodationDto([
    void updates(RecordRecruitmentAccommodationDtoBuilder b),
  ]) = _$RecordRecruitmentAccommodationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordRecruitmentAccommodationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordRecruitmentAccommodationDto> get serializer =>
      _$RecordRecruitmentAccommodationDtoSerializer();
}

class _$RecordRecruitmentAccommodationDtoSerializer
    implements PrimitiveSerializer<RecordRecruitmentAccommodationDto> {
  @override
  final Iterable<Type> types = const [
    RecordRecruitmentAccommodationDto,
    _$RecordRecruitmentAccommodationDto,
  ];

  @override
  final String wireName = r'RecordRecruitmentAccommodationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordRecruitmentAccommodationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'note';
    yield serializers.serialize(
      object.note,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordRecruitmentAccommodationDto object, {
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
    required RecordRecruitmentAccommodationDtoBuilder result,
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
        case r'note':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.note = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordRecruitmentAccommodationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordRecruitmentAccommodationDtoBuilder();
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
