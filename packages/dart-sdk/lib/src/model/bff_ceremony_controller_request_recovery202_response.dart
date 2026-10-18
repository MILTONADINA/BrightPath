//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/bff_accepted_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bff_ceremony_controller_request_recovery202_response.g.dart';

/// BffCeremonyControllerRequestRecovery202Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class BffCeremonyControllerRequestRecovery202Response
    implements
        Built<
          BffCeremonyControllerRequestRecovery202Response,
          BffCeremonyControllerRequestRecovery202ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BffAcceptedResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  BffCeremonyControllerRequestRecovery202Response._();

  factory BffCeremonyControllerRequestRecovery202Response([
    void updates(BffCeremonyControllerRequestRecovery202ResponseBuilder b),
  ]) = _$BffCeremonyControllerRequestRecovery202Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    BffCeremonyControllerRequestRecovery202ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BffCeremonyControllerRequestRecovery202Response>
  get serializer =>
      _$BffCeremonyControllerRequestRecovery202ResponseSerializer();
}

class _$BffCeremonyControllerRequestRecovery202ResponseSerializer
    implements
        PrimitiveSerializer<BffCeremonyControllerRequestRecovery202Response> {
  @override
  final Iterable<Type> types = const [
    BffCeremonyControllerRequestRecovery202Response,
    _$BffCeremonyControllerRequestRecovery202Response,
  ];

  @override
  final String wireName = r'BffCeremonyControllerRequestRecovery202Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BffCeremonyControllerRequestRecovery202Response object, {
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
      specifiedType: const FullType(BffAcceptedResponseDto),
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
    BffCeremonyControllerRequestRecovery202Response object, {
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
    required BffCeremonyControllerRequestRecovery202ResponseBuilder result,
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
                    specifiedType: const FullType(BffAcceptedResponseDto),
                  )
                  as BffAcceptedResponseDto;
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
  BffCeremonyControllerRequestRecovery202Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BffCeremonyControllerRequestRecovery202ResponseBuilder();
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
