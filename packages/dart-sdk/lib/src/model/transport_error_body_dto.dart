//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transport_error_body_dto.g.dart';

/// TransportErrorBodyDto
///
/// Properties:
/// * [code] - Machine-readable discriminator, e.g. TRANSPORT.INTENT.CONFLICT or a TRANSPORT.* refusal code. A body that fails DTO validation is VALIDATION.FAILED; a malformed path id (ParseUUIDPipe) is BAD_REQUEST.
/// * [message] - Human-readable text; carries no detail
/// * [errors] - Validation messages keyed by source (validation or fields), present on a DTO-validation 400
/// * [details] - Structured detail a domain refusal attaches (for example the open custody events); absent otherwise
@BuiltValue()
abstract class TransportErrorBodyDto
    implements Built<TransportErrorBodyDto, TransportErrorBodyDtoBuilder> {
  /// Machine-readable discriminator, e.g. TRANSPORT.INTENT.CONFLICT or a TRANSPORT.* refusal code. A body that fails DTO validation is VALIDATION.FAILED; a malformed path id (ParseUUIDPipe) is BAD_REQUEST.
  @BuiltValueField(wireName: r'code')
  String get code;

  /// Human-readable text; carries no detail
  @BuiltValueField(wireName: r'message')
  String get message;

  /// Validation messages keyed by source (validation or fields), present on a DTO-validation 400
  @BuiltValueField(wireName: r'errors')
  BuiltMap<String, BuiltList<String>>? get errors;

  /// Structured detail a domain refusal attaches (for example the open custody events); absent otherwise
  @BuiltValueField(wireName: r'details')
  BuiltMap<String, JsonObject?>? get details;

  TransportErrorBodyDto._();

  factory TransportErrorBodyDto([
    void updates(TransportErrorBodyDtoBuilder b),
  ]) = _$TransportErrorBodyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TransportErrorBodyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TransportErrorBodyDto> get serializer =>
      _$TransportErrorBodyDtoSerializer();
}

class _$TransportErrorBodyDtoSerializer
    implements PrimitiveSerializer<TransportErrorBodyDto> {
  @override
  final Iterable<Type> types = const [
    TransportErrorBodyDto,
    _$TransportErrorBodyDto,
  ];

  @override
  final String wireName = r'TransportErrorBodyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransportErrorBodyDto object, {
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
    if (object.errors != null) {
      yield r'errors';
      yield serializers.serialize(
        object.errors,
        specifiedType: const FullType(BuiltMap, [
          FullType(String),
          FullType(BuiltList, [FullType(String)]),
        ]),
      );
    }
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
    TransportErrorBodyDto object, {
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
    required TransportErrorBodyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        case r'errors':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType(BuiltList, [FullType(String)]),
                    ]),
                  )
                  as BuiltMap<String, BuiltList<String>>;
          result.errors.replace(valueDes);
          break;
        case r'details':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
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
  TransportErrorBodyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TransportErrorBodyDtoBuilder();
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
