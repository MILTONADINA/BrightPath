//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/auth_ceremonies_application_received_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'application_intake_controller_submit202_response.g.dart';

/// ApplicationIntakeControllerSubmit202Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class ApplicationIntakeControllerSubmit202Response
    implements
        Built<
          ApplicationIntakeControllerSubmit202Response,
          ApplicationIntakeControllerSubmit202ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AuthCeremoniesApplicationReceivedDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  ApplicationIntakeControllerSubmit202Response._();

  factory ApplicationIntakeControllerSubmit202Response([
    void updates(ApplicationIntakeControllerSubmit202ResponseBuilder b),
  ]) = _$ApplicationIntakeControllerSubmit202Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    ApplicationIntakeControllerSubmit202ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApplicationIntakeControllerSubmit202Response>
  get serializer => _$ApplicationIntakeControllerSubmit202ResponseSerializer();
}

class _$ApplicationIntakeControllerSubmit202ResponseSerializer
    implements
        PrimitiveSerializer<ApplicationIntakeControllerSubmit202Response> {
  @override
  final Iterable<Type> types = const [
    ApplicationIntakeControllerSubmit202Response,
    _$ApplicationIntakeControllerSubmit202Response,
  ];

  @override
  final String wireName = r'ApplicationIntakeControllerSubmit202Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApplicationIntakeControllerSubmit202Response object, {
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
      specifiedType: const FullType(AuthCeremoniesApplicationReceivedDto),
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
    ApplicationIntakeControllerSubmit202Response object, {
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
    required ApplicationIntakeControllerSubmit202ResponseBuilder result,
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
                      AuthCeremoniesApplicationReceivedDto,
                    ),
                  )
                  as AuthCeremoniesApplicationReceivedDto;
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
  ApplicationIntakeControllerSubmit202Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApplicationIntakeControllerSubmit202ResponseBuilder();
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
