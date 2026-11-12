//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'file_lifecycle_attach_dto.g.dart';

/// FileLifecycleAttachDto
///
/// Properties:
/// * [entityType]
/// * [entityId]
@BuiltValue()
abstract class FileLifecycleAttachDto
    implements Built<FileLifecycleAttachDto, FileLifecycleAttachDtoBuilder> {
  @BuiltValueField(wireName: r'entity_type')
  String get entityType;

  @BuiltValueField(wireName: r'entity_id')
  String get entityId;

  FileLifecycleAttachDto._();

  factory FileLifecycleAttachDto([
    void updates(FileLifecycleAttachDtoBuilder b),
  ]) = _$FileLifecycleAttachDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FileLifecycleAttachDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FileLifecycleAttachDto> get serializer =>
      _$FileLifecycleAttachDtoSerializer();
}

class _$FileLifecycleAttachDtoSerializer
    implements PrimitiveSerializer<FileLifecycleAttachDto> {
  @override
  final Iterable<Type> types = const [
    FileLifecycleAttachDto,
    _$FileLifecycleAttachDto,
  ];

  @override
  final String wireName = r'FileLifecycleAttachDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FileLifecycleAttachDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    FileLifecycleAttachDto object, {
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
    required FileLifecycleAttachDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
  FileLifecycleAttachDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FileLifecycleAttachDtoBuilder();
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
