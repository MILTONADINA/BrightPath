//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_partition_write_answer_dto.g.dart';

/// EmploymentPartitionWriteAnswerDto
///
/// Properties:
/// * [id]
/// * [employmentId]
/// * [organizationId]
/// * [partition]
/// * [actedBy]
@BuiltValue()
abstract class EmploymentPartitionWriteAnswerDto
    implements
        Built<EmploymentPartitionWriteAnswerDto,
            EmploymentPartitionWriteAnswerDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'employment_id')
  String get employmentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'partition')
  String get partition;

  @BuiltValueField(wireName: r'acted_by')
  String get actedBy;

  EmploymentPartitionWriteAnswerDto._();

  factory EmploymentPartitionWriteAnswerDto(
          [void updates(EmploymentPartitionWriteAnswerDtoBuilder b)]) =
      _$EmploymentPartitionWriteAnswerDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentPartitionWriteAnswerDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentPartitionWriteAnswerDto> get serializer =>
      _$EmploymentPartitionWriteAnswerDtoSerializer();
}

class _$EmploymentPartitionWriteAnswerDtoSerializer
    implements PrimitiveSerializer<EmploymentPartitionWriteAnswerDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentPartitionWriteAnswerDto,
    _$EmploymentPartitionWriteAnswerDto
  ];

  @override
  final String wireName = r'EmploymentPartitionWriteAnswerDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentPartitionWriteAnswerDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'employment_id';
    yield serializers.serialize(
      object.employmentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'partition';
    yield serializers.serialize(
      object.partition,
      specifiedType: const FullType(String),
    );
    yield r'acted_by';
    yield serializers.serialize(
      object.actedBy,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentPartitionWriteAnswerDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required EmploymentPartitionWriteAnswerDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'employment_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.employmentId = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'partition':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.partition = valueDes;
          break;
        case r'acted_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.actedBy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentPartitionWriteAnswerDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentPartitionWriteAnswerDtoBuilder();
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
