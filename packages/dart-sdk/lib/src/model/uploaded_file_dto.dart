//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'uploaded_file_dto.g.dart';

/// UploadedFileDto
///
/// Properties:
/// * [id] - Attachment record id.
/// * [name] - Sanitised file name.
/// * [url] - Storage URL of the uploaded object.
/// * [type] - Sanitised stored content type.
/// * [size] - Stored size in bytes.
@BuiltValue()
abstract class UploadedFileDto
    implements Built<UploadedFileDto, UploadedFileDtoBuilder> {
  /// Attachment record id.
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Sanitised file name.
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Storage URL of the uploaded object.
  @BuiltValueField(wireName: r'url')
  String get url;

  /// Sanitised stored content type.
  @BuiltValueField(wireName: r'type')
  String get type;

  /// Stored size in bytes.
  @BuiltValueField(wireName: r'size')
  num get size;

  UploadedFileDto._();

  factory UploadedFileDto([void updates(UploadedFileDtoBuilder b)]) =
      _$UploadedFileDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UploadedFileDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UploadedFileDto> get serializer =>
      _$UploadedFileDtoSerializer();
}

class _$UploadedFileDtoSerializer
    implements PrimitiveSerializer<UploadedFileDto> {
  @override
  final Iterable<Type> types = const [UploadedFileDto, _$UploadedFileDto];

  @override
  final String wireName = r'UploadedFileDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UploadedFileDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'url';
    yield serializers.serialize(
      object.url,
      specifiedType: const FullType(String),
    );
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(String),
    );
    yield r'size';
    yield serializers.serialize(
      object.size,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UploadedFileDto object, {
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
    required UploadedFileDtoBuilder result,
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
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'url':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.url = valueDes;
          break;
        case r'type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.type = valueDes;
          break;
        case r'size':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.size = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UploadedFileDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UploadedFileDtoBuilder();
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
