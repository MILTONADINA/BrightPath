//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/web_ceremony_accepted_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recovery_ceremony_controller_start_recovery202_response.g.dart';

/// RecoveryCeremonyControllerStartRecovery202Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class RecoveryCeremonyControllerStartRecovery202Response
    implements
        Built<
          RecoveryCeremonyControllerStartRecovery202Response,
          RecoveryCeremonyControllerStartRecovery202ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  WebCeremonyAcceptedDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  RecoveryCeremonyControllerStartRecovery202Response._();

  factory RecoveryCeremonyControllerStartRecovery202Response([
    void updates(RecoveryCeremonyControllerStartRecovery202ResponseBuilder b),
  ]) = _$RecoveryCeremonyControllerStartRecovery202Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    RecoveryCeremonyControllerStartRecovery202ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecoveryCeremonyControllerStartRecovery202Response>
  get serializer =>
      _$RecoveryCeremonyControllerStartRecovery202ResponseSerializer();
}

class _$RecoveryCeremonyControllerStartRecovery202ResponseSerializer
    implements
        PrimitiveSerializer<
          RecoveryCeremonyControllerStartRecovery202Response
        > {
  @override
  final Iterable<Type> types = const [
    RecoveryCeremonyControllerStartRecovery202Response,
    _$RecoveryCeremonyControllerStartRecovery202Response,
  ];

  @override
  final String wireName = r'RecoveryCeremonyControllerStartRecovery202Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecoveryCeremonyControllerStartRecovery202Response object, {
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
      specifiedType: const FullType(WebCeremonyAcceptedDto),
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
    RecoveryCeremonyControllerStartRecovery202Response object, {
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
    required RecoveryCeremonyControllerStartRecovery202ResponseBuilder result,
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
                    specifiedType: const FullType(WebCeremonyAcceptedDto),
                  )
                  as WebCeremonyAcceptedDto;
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
  RecoveryCeremonyControllerStartRecovery202Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecoveryCeremonyControllerStartRecovery202ResponseBuilder();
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
