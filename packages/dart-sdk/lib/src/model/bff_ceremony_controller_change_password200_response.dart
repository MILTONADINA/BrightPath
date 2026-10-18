//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/bff_password_change_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bff_ceremony_controller_change_password200_response.g.dart';

/// BffCeremonyControllerChangePassword200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class BffCeremonyControllerChangePassword200Response
    implements
        Built<
          BffCeremonyControllerChangePassword200Response,
          BffCeremonyControllerChangePassword200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BffPasswordChangeResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  BffCeremonyControllerChangePassword200Response._();

  factory BffCeremonyControllerChangePassword200Response([
    void updates(BffCeremonyControllerChangePassword200ResponseBuilder b),
  ]) = _$BffCeremonyControllerChangePassword200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    BffCeremonyControllerChangePassword200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BffCeremonyControllerChangePassword200Response>
  get serializer =>
      _$BffCeremonyControllerChangePassword200ResponseSerializer();
}

class _$BffCeremonyControllerChangePassword200ResponseSerializer
    implements
        PrimitiveSerializer<BffCeremonyControllerChangePassword200Response> {
  @override
  final Iterable<Type> types = const [
    BffCeremonyControllerChangePassword200Response,
    _$BffCeremonyControllerChangePassword200Response,
  ];

  @override
  final String wireName = r'BffCeremonyControllerChangePassword200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BffCeremonyControllerChangePassword200Response object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BffPasswordChangeResponseDto),
    );
    if (object.message != null) {
      yield r'message';
      yield serializers.serialize(
        object.message,
        specifiedType: const FullType(String),
      );
    }
    if (object.meta != null) {
      yield r'meta';
      yield serializers.serialize(
        object.meta,
        specifiedType: const FullType(BrightPathResponseMeta),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    BffCeremonyControllerChangePassword200Response object, {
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
    required BffCeremonyControllerChangePassword200ResponseBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BffPasswordChangeResponseDto),
                  )
                  as BffPasswordChangeResponseDto;
          result.data.replace(valueDes);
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
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BrightPathResponseMeta),
                  )
                  as BrightPathResponseMeta;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BffCeremonyControllerChangePassword200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BffCeremonyControllerChangePassword200ResponseBuilder();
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
