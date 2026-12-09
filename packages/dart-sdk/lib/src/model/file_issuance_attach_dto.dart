//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'file_issuance_attach_dto.g.dart';

/// FileIssuanceAttachDto
///
/// Properties:
/// * [organizationId] - Operational school leaf
/// * [entityType]
/// * [entityId]
@BuiltValue()
abstract class FileIssuanceAttachDto
    implements Built<FileIssuanceAttachDto, FileIssuanceAttachDtoBuilder> {
  /// Operational school leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'entity_type')
  String get entityType;

  @BuiltValueField(wireName: r'entity_id')
  String get entityId;

  FileIssuanceAttachDto._();

  factory FileIssuanceAttachDto([
    void updates(FileIssuanceAttachDtoBuilder b),
  ]) = _$FileIssuanceAttachDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FileIssuanceAttachDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FileIssuanceAttachDto> get serializer =>
      _$FileIssuanceAttachDtoSerializer();
}

class _$FileIssuanceAttachDtoSerializer
    implements PrimitiveSerializer<FileIssuanceAttachDto> {
  @override
  final Iterable<Type> types = const [
    FileIssuanceAttachDto,
    _$FileIssuanceAttachDto,
  ];

  @override
  final String wireName = r'FileIssuanceAttachDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FileIssuanceAttachDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'entity_type';
    yield serializers.serialize(
      object.entityType,
      specifiedType: const FullType(String),
    );
    yield r'entity_id';
    yield serializers.serialize(
      object.entityId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FileIssuanceAttachDto object, {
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
    required FileIssuanceAttachDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'entity_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.entityType = valueDes;
          break;
        case r'entity_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.entityId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FileIssuanceAttachDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FileIssuanceAttachDtoBuilder();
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
