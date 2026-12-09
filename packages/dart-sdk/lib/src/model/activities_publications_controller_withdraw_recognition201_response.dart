//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/activity_recognition_withdrawal_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activities_publications_controller_withdraw_recognition201_response.g.dart';

/// ActivitiesPublicationsControllerWithdrawRecognition201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class ActivitiesPublicationsControllerWithdrawRecognition201Response
    implements
        Built<
          ActivitiesPublicationsControllerWithdrawRecognition201Response,
          ActivitiesPublicationsControllerWithdrawRecognition201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  ActivityRecognitionWithdrawalViewDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  ActivitiesPublicationsControllerWithdrawRecognition201Response._();

  factory ActivitiesPublicationsControllerWithdrawRecognition201Response([
    void updates(
      ActivitiesPublicationsControllerWithdrawRecognition201ResponseBuilder b,
    ),
  ]) = _$ActivitiesPublicationsControllerWithdrawRecognition201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    ActivitiesPublicationsControllerWithdrawRecognition201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    ActivitiesPublicationsControllerWithdrawRecognition201Response
  >
  get serializer =>
      _$ActivitiesPublicationsControllerWithdrawRecognition201ResponseSerializer();
}

class _$ActivitiesPublicationsControllerWithdrawRecognition201ResponseSerializer
    implements
        PrimitiveSerializer<
          ActivitiesPublicationsControllerWithdrawRecognition201Response
        > {
  @override
  final Iterable<Type> types = const [
    ActivitiesPublicationsControllerWithdrawRecognition201Response,
    _$ActivitiesPublicationsControllerWithdrawRecognition201Response,
  ];

  @override
  final String wireName =
      r'ActivitiesPublicationsControllerWithdrawRecognition201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivitiesPublicationsControllerWithdrawRecognition201Response object, {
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
      specifiedType: const FullType(ActivityRecognitionWithdrawalViewDto),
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
    ActivitiesPublicationsControllerWithdrawRecognition201Response object, {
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
    required ActivitiesPublicationsControllerWithdrawRecognition201ResponseBuilder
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
                      ActivityRecognitionWithdrawalViewDto,
                    ),
                  )
                  as ActivityRecognitionWithdrawalViewDto;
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
  ActivitiesPublicationsControllerWithdrawRecognition201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        ActivitiesPublicationsControllerWithdrawRecognition201ResponseBuilder();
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
