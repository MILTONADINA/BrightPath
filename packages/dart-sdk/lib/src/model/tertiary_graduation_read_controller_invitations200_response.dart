//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/tertiary_graduation_invitation_page_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_graduation_read_controller_invitations200_response.g.dart';

/// TertiaryGraduationReadControllerInvitations200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TertiaryGraduationReadControllerInvitations200Response
    implements
        Built<
          TertiaryGraduationReadControllerInvitations200Response,
          TertiaryGraduationReadControllerInvitations200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  TertiaryGraduationInvitationPageDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TertiaryGraduationReadControllerInvitations200Response._();

  factory TertiaryGraduationReadControllerInvitations200Response([
    void updates(
      TertiaryGraduationReadControllerInvitations200ResponseBuilder b,
    ),
  ]) = _$TertiaryGraduationReadControllerInvitations200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TertiaryGraduationReadControllerInvitations200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryGraduationReadControllerInvitations200Response>
  get serializer =>
      _$TertiaryGraduationReadControllerInvitations200ResponseSerializer();
}

class _$TertiaryGraduationReadControllerInvitations200ResponseSerializer
    implements
        PrimitiveSerializer<
          TertiaryGraduationReadControllerInvitations200Response
        > {
  @override
  final Iterable<Type> types = const [
    TertiaryGraduationReadControllerInvitations200Response,
    _$TertiaryGraduationReadControllerInvitations200Response,
  ];

  @override
  final String wireName =
      r'TertiaryGraduationReadControllerInvitations200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryGraduationReadControllerInvitations200Response object, {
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
      specifiedType: const FullType(TertiaryGraduationInvitationPageDto),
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
    TertiaryGraduationReadControllerInvitations200Response object, {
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
    required TertiaryGraduationReadControllerInvitations200ResponseBuilder
    result,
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
                      TertiaryGraduationInvitationPageDto,
                    ),
                  )
                  as TertiaryGraduationInvitationPageDto;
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
  TertiaryGraduationReadControllerInvitations200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        TertiaryGraduationReadControllerInvitations200ResponseBuilder();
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
