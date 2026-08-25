//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'api_key_page_info_dto.g.dart';

/// ApiKeyPageInfoDto
///
/// Properties:
/// * [hasMore]
/// * [nextCursor]
@BuiltValue()
abstract class ApiKeyPageInfoDto
    implements Built<ApiKeyPageInfoDto, ApiKeyPageInfoDtoBuilder> {
  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  ApiKeyPageInfoDto._();

  factory ApiKeyPageInfoDto([void updates(ApiKeyPageInfoDtoBuilder b)]) =
      _$ApiKeyPageInfoDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApiKeyPageInfoDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApiKeyPageInfoDto> get serializer =>
      _$ApiKeyPageInfoDtoSerializer();
}

class _$ApiKeyPageInfoDtoSerializer
    implements PrimitiveSerializer<ApiKeyPageInfoDto> {
  @override
  final Iterable<Type> types = const [ApiKeyPageInfoDto, _$ApiKeyPageInfoDto];

  @override
  final String wireName = r'ApiKeyPageInfoDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApiKeyPageInfoDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'hasMore';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
    if (object.nextCursor != null) {
      yield r'nextCursor';
      yield serializers.serialize(
        object.nextCursor,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ApiKeyPageInfoDto object, {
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
    required ApiKeyPageInfoDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'hasMore':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.hasMore = valueDes;
          break;
        case r'nextCursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApiKeyPageInfoDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApiKeyPageInfoDtoBuilder();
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
