//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_media_view_dto.g.dart';

/// LmsMediaViewDto
///
/// Properties:
/// * [id]
/// * [version]
/// * [codec]
/// * [container]
/// * [byteSize] - Bytes, as a decimal string
@BuiltValue()
abstract class LmsMediaViewDto
    implements Built<LmsMediaViewDto, LmsMediaViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'codec')
  String get codec;

  @BuiltValueField(wireName: r'container')
  String get container;

  /// Bytes, as a decimal string
  @BuiltValueField(wireName: r'byteSize')
  String get byteSize;

  LmsMediaViewDto._();

  factory LmsMediaViewDto([void updates(LmsMediaViewDtoBuilder b)]) =
      _$LmsMediaViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsMediaViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsMediaViewDto> get serializer =>
      _$LmsMediaViewDtoSerializer();
}

class _$LmsMediaViewDtoSerializer
    implements PrimitiveSerializer<LmsMediaViewDto> {
  @override
  final Iterable<Type> types = const [LmsMediaViewDto, _$LmsMediaViewDto];

  @override
  final String wireName = r'LmsMediaViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsMediaViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'codec';
    yield serializers.serialize(
      object.codec,
      specifiedType: const FullType(String),
    );
    yield r'container';
    yield serializers.serialize(
      object.container,
      specifiedType: const FullType(String),
    );
    yield r'byteSize';
    yield serializers.serialize(
      object.byteSize,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsMediaViewDto object, {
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
    required LmsMediaViewDtoBuilder result,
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
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'codec':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.codec = valueDes;
          break;
        case r'container':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.container = valueDes;
          break;
        case r'byteSize':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.byteSize = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsMediaViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsMediaViewDtoBuilder();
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
