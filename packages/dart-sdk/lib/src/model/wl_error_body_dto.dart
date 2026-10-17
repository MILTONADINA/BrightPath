//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'wl_error_body_dto.g.dart';

/// WlErrorBodyDto
///
/// Properties:
/// * [code] - Stable DOMAIN.CATEGORY.SPECIFIC refusal code
/// * [message] - Plain-language reason; never a raw error
/// * [details] - Safe, structured facts such as the versions in conflict
@BuiltValue()
abstract class WlErrorBodyDto
    implements Built<WlErrorBodyDto, WlErrorBodyDtoBuilder> {
  /// Stable DOMAIN.CATEGORY.SPECIFIC refusal code
  @BuiltValueField(wireName: r'code')
  String get code;

  /// Plain-language reason; never a raw error
  @BuiltValueField(wireName: r'message')
  String get message;

  /// Safe, structured facts such as the versions in conflict
  @BuiltValueField(wireName: r'details')
  BuiltMap<String, JsonObject?>? get details;

  WlErrorBodyDto._();

  factory WlErrorBodyDto([void updates(WlErrorBodyDtoBuilder b)]) =
      _$WlErrorBodyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WlErrorBodyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WlErrorBodyDto> get serializer =>
      _$WlErrorBodyDtoSerializer();
}

class _$WlErrorBodyDtoSerializer
    implements PrimitiveSerializer<WlErrorBodyDto> {
  @override
  final Iterable<Type> types = const [WlErrorBodyDto, _$WlErrorBodyDto];

  @override
  final String wireName = r'WlErrorBodyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WlErrorBodyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'message';
    yield serializers.serialize(
      object.message,
      specifiedType: const FullType(String),
    );
    if (object.details != null) {
      yield r'details';
      yield serializers.serialize(
        object.details,
        specifiedType: const FullType(BuiltMap, [
          FullType(String),
          FullType.nullable(JsonObject),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    WlErrorBodyDto object, {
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
    required WlErrorBodyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.code = valueDes;
          break;
        case r'message':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.message = valueDes;
          break;
        case r'details':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltMap, [
              FullType(String),
              FullType.nullable(JsonObject),
            ]),
          ) as BuiltMap<String, JsonObject?>;
          result.details.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WlErrorBodyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WlErrorBodyDtoBuilder();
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
