//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/web_native_credentials_session_fact_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'web_native_credentials_session_page_dto.g.dart';

/// WebNativeCredentialsSessionPageDto
///
/// Properties:
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class WebNativeCredentialsSessionPageDto
    implements
        Built<
          WebNativeCredentialsSessionPageDto,
          WebNativeCredentialsSessionPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<WebNativeCredentialsSessionFactDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  WebNativeCredentialsSessionPageDto._();

  factory WebNativeCredentialsSessionPageDto([
    void updates(WebNativeCredentialsSessionPageDtoBuilder b),
  ]) = _$WebNativeCredentialsSessionPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WebNativeCredentialsSessionPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WebNativeCredentialsSessionPageDto> get serializer =>
      _$WebNativeCredentialsSessionPageDtoSerializer();
}

class _$WebNativeCredentialsSessionPageDtoSerializer
    implements PrimitiveSerializer<WebNativeCredentialsSessionPageDto> {
  @override
  final Iterable<Type> types = const [
    WebNativeCredentialsSessionPageDto,
    _$WebNativeCredentialsSessionPageDto,
  ];

  @override
  final String wireName = r'WebNativeCredentialsSessionPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WebNativeCredentialsSessionPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(WebNativeCredentialsSessionFactDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    WebNativeCredentialsSessionPageDto object, {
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
    required WebNativeCredentialsSessionPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(WebNativeCredentialsSessionFactDto),
                    ]),
                  )
                  as BuiltList<WebNativeCredentialsSessionFactDto>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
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
  WebNativeCredentialsSessionPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WebNativeCredentialsSessionPageDtoBuilder();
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
