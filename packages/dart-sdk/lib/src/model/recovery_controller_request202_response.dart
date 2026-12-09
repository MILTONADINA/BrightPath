//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/auth_ceremonies_recovery_accepted_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recovery_controller_request202_response.g.dart';

/// RecoveryControllerRequest202Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class RecoveryControllerRequest202Response
    implements
        Built<
          RecoveryControllerRequest202Response,
          RecoveryControllerRequest202ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AuthCeremoniesRecoveryAcceptedDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  RecoveryControllerRequest202Response._();

  factory RecoveryControllerRequest202Response([
    void updates(RecoveryControllerRequest202ResponseBuilder b),
  ]) = _$RecoveryControllerRequest202Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecoveryControllerRequest202ResponseBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecoveryControllerRequest202Response> get serializer =>
      _$RecoveryControllerRequest202ResponseSerializer();
}

class _$RecoveryControllerRequest202ResponseSerializer
    implements PrimitiveSerializer<RecoveryControllerRequest202Response> {
  @override
  final Iterable<Type> types = const [
    RecoveryControllerRequest202Response,
    _$RecoveryControllerRequest202Response,
  ];

  @override
  final String wireName = r'RecoveryControllerRequest202Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecoveryControllerRequest202Response object, {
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
      specifiedType: const FullType(AuthCeremoniesRecoveryAcceptedDto),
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
    RecoveryControllerRequest202Response object, {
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
    required RecoveryControllerRequest202ResponseBuilder result,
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
                    specifiedType: const FullType(
                      AuthCeremoniesRecoveryAcceptedDto,
                    ),
                  )
                  as AuthCeremoniesRecoveryAcceptedDto;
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
  RecoveryControllerRequest202Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecoveryControllerRequest202ResponseBuilder();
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
