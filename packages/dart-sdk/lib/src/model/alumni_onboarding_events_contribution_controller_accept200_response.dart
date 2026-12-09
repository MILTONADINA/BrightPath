//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/alumni_onboard_binding_result_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_onboarding_events_contribution_controller_accept200_response.g.dart';

/// AlumniOnboardingEventsContributionControllerAccept200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AlumniOnboardingEventsContributionControllerAccept200Response
    implements
        Built<
          AlumniOnboardingEventsContributionControllerAccept200Response,
          AlumniOnboardingEventsContributionControllerAccept200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AlumniOnboardBindingResultDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AlumniOnboardingEventsContributionControllerAccept200Response._();

  factory AlumniOnboardingEventsContributionControllerAccept200Response([
    void updates(
      AlumniOnboardingEventsContributionControllerAccept200ResponseBuilder b,
    ),
  ]) = _$AlumniOnboardingEventsContributionControllerAccept200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AlumniOnboardingEventsContributionControllerAccept200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    AlumniOnboardingEventsContributionControllerAccept200Response
  >
  get serializer =>
      _$AlumniOnboardingEventsContributionControllerAccept200ResponseSerializer();
}

class _$AlumniOnboardingEventsContributionControllerAccept200ResponseSerializer
    implements
        PrimitiveSerializer<
          AlumniOnboardingEventsContributionControllerAccept200Response
        > {
  @override
  final Iterable<Type> types = const [
    AlumniOnboardingEventsContributionControllerAccept200Response,
    _$AlumniOnboardingEventsContributionControllerAccept200Response,
  ];

  @override
  final String wireName =
      r'AlumniOnboardingEventsContributionControllerAccept200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOnboardingEventsContributionControllerAccept200Response object, {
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
      specifiedType: const FullType(AlumniOnboardBindingResultDto),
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
    AlumniOnboardingEventsContributionControllerAccept200Response object, {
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
    required AlumniOnboardingEventsContributionControllerAccept200ResponseBuilder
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
                      AlumniOnboardBindingResultDto,
                    ),
                  )
                  as AlumniOnboardBindingResultDto;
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
  AlumniOnboardingEventsContributionControllerAccept200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        AlumniOnboardingEventsContributionControllerAccept200ResponseBuilder();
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
