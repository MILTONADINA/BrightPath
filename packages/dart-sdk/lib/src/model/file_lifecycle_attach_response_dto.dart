//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'file_lifecycle_attach_response_dto.g.dart';

/// FileLifecycleAttachResponseDto
///
/// Properties:
/// * [id]
/// * [entityType]
/// * [entityId]
@BuiltValue()
abstract class FileLifecycleAttachResponseDto
    implements
        Built<
          FileLifecycleAttachResponseDto,
          FileLifecycleAttachResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'entity_type')
  String get entityType;

  @BuiltValueField(wireName: r'entity_id')
  String get entityId;

  FileLifecycleAttachResponseDto._();

  factory FileLifecycleAttachResponseDto([
    void updates(FileLifecycleAttachResponseDtoBuilder b),
  ]) = _$FileLifecycleAttachResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FileLifecycleAttachResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FileLifecycleAttachResponseDto> get serializer =>
      _$FileLifecycleAttachResponseDtoSerializer();
}

class _$FileLifecycleAttachResponseDtoSerializer
    implements PrimitiveSerializer<FileLifecycleAttachResponseDto> {
  @override
  final Iterable<Type> types = const [
    FileLifecycleAttachResponseDto,
    _$FileLifecycleAttachResponseDto,
  ];

  @override
  final String wireName = r'FileLifecycleAttachResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FileLifecycleAttachResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
    FileLifecycleAttachResponseDto object, {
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
    required FileLifecycleAttachResponseDtoBuilder result,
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
        case r'entity_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.entityType = valueDes;
          break;
        case r'entity_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  FileLifecycleAttachResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FileLifecycleAttachResponseDtoBuilder();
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
