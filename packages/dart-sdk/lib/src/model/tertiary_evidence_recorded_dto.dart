//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_evidence_recorded_dto.g.dart';

/// TertiaryEvidenceRecordedDto
///
/// Properties:
/// * [id]
/// * [createdAt]
@BuiltValue()
abstract class TertiaryEvidenceRecordedDto
    implements
        Built<TertiaryEvidenceRecordedDto, TertiaryEvidenceRecordedDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  TertiaryEvidenceRecordedDto._();

  factory TertiaryEvidenceRecordedDto([
    void updates(TertiaryEvidenceRecordedDtoBuilder b),
  ]) = _$TertiaryEvidenceRecordedDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryEvidenceRecordedDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryEvidenceRecordedDto> get serializer =>
      _$TertiaryEvidenceRecordedDtoSerializer();
}

class _$TertiaryEvidenceRecordedDtoSerializer
    implements PrimitiveSerializer<TertiaryEvidenceRecordedDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryEvidenceRecordedDto,
    _$TertiaryEvidenceRecordedDto,
  ];

  @override
  final String wireName = r'TertiaryEvidenceRecordedDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryEvidenceRecordedDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryEvidenceRecordedDto object, {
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
    required TertiaryEvidenceRecordedDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryEvidenceRecordedDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryEvidenceRecordedDtoBuilder();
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
