//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/participation_row_page.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activities_participation_controller_find_participation200_response.g.dart';

/// ActivitiesParticipationControllerFindParticipation200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class ActivitiesParticipationControllerFindParticipation200Response
    implements
        Built<
          ActivitiesParticipationControllerFindParticipation200Response,
          ActivitiesParticipationControllerFindParticipation200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  ParticipationRowPage get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  ActivitiesParticipationControllerFindParticipation200Response._();

  factory ActivitiesParticipationControllerFindParticipation200Response([
    void updates(
      ActivitiesParticipationControllerFindParticipation200ResponseBuilder b,
    ),
  ]) = _$ActivitiesParticipationControllerFindParticipation200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    ActivitiesParticipationControllerFindParticipation200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    ActivitiesParticipationControllerFindParticipation200Response
  >
  get serializer =>
      _$ActivitiesParticipationControllerFindParticipation200ResponseSerializer();
}

class _$ActivitiesParticipationControllerFindParticipation200ResponseSerializer
    implements
        PrimitiveSerializer<
          ActivitiesParticipationControllerFindParticipation200Response
        > {
  @override
  final Iterable<Type> types = const [
    ActivitiesParticipationControllerFindParticipation200Response,
    _$ActivitiesParticipationControllerFindParticipation200Response,
  ];

  @override
  final String wireName =
      r'ActivitiesParticipationControllerFindParticipation200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivitiesParticipationControllerFindParticipation200Response object, {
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
      specifiedType: const FullType(ParticipationRowPage),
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
    ActivitiesParticipationControllerFindParticipation200Response object, {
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
    required ActivitiesParticipationControllerFindParticipation200ResponseBuilder
    result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ParticipationRowPage),
          ) as ParticipationRowPage;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BrightPathResponseMeta),
          ) as BrightPathResponseMeta;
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
  ActivitiesParticipationControllerFindParticipation200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        ActivitiesParticipationControllerFindParticipation200ResponseBuilder();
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
