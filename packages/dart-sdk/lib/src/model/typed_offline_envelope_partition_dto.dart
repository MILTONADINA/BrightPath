//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'typed_offline_envelope_partition_dto.g.dart';

/// TypedOfflineEnvelopePartitionDto
///
/// Properties:
/// * [principalId]
/// * [tenantId]
/// * [schoolId] - ADR-006 leaf school (organization) id
/// * [schemaProfileVersion]
@BuiltValue()
abstract class TypedOfflineEnvelopePartitionDto
    implements
        Built<
          TypedOfflineEnvelopePartitionDto,
          TypedOfflineEnvelopePartitionDtoBuilder
        > {
  @BuiltValueField(wireName: r'principal_id')
  String get principalId;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  /// ADR-006 leaf school (organization) id
  @BuiltValueField(wireName: r'school_id')
  String get schoolId;

  @BuiltValueField(wireName: r'schema_profile_version')
  String get schemaProfileVersion;

  TypedOfflineEnvelopePartitionDto._();

  factory TypedOfflineEnvelopePartitionDto([
    void updates(TypedOfflineEnvelopePartitionDtoBuilder b),
  ]) = _$TypedOfflineEnvelopePartitionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TypedOfflineEnvelopePartitionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TypedOfflineEnvelopePartitionDto> get serializer =>
      _$TypedOfflineEnvelopePartitionDtoSerializer();
}

class _$TypedOfflineEnvelopePartitionDtoSerializer
    implements PrimitiveSerializer<TypedOfflineEnvelopePartitionDto> {
  @override
  final Iterable<Type> types = const [
    TypedOfflineEnvelopePartitionDto,
    _$TypedOfflineEnvelopePartitionDto,
  ];

  @override
  final String wireName = r'TypedOfflineEnvelopePartitionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TypedOfflineEnvelopePartitionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'principal_id';
    yield serializers.serialize(
      object.principalId,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'school_id';
    yield serializers.serialize(
      object.schoolId,
      specifiedType: const FullType(String),
    );
    yield r'schema_profile_version';
    yield serializers.serialize(
      object.schemaProfileVersion,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TypedOfflineEnvelopePartitionDto object, {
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
    required TypedOfflineEnvelopePartitionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'principal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.principalId = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'school_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schoolId = valueDes;
          break;
        case r'schema_profile_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schemaProfileVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TypedOfflineEnvelopePartitionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TypedOfflineEnvelopePartitionDtoBuilder();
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
