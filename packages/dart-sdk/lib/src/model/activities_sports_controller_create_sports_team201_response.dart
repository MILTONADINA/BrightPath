//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/activities_sports_team_view_dto.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activities_sports_controller_create_sports_team201_response.g.dart';

/// ActivitiesSportsControllerCreateSportsTeam201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class ActivitiesSportsControllerCreateSportsTeam201Response
    implements
        Built<
          ActivitiesSportsControllerCreateSportsTeam201Response,
          ActivitiesSportsControllerCreateSportsTeam201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  ActivitiesSportsTeamViewDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  ActivitiesSportsControllerCreateSportsTeam201Response._();

  factory ActivitiesSportsControllerCreateSportsTeam201Response([
    void updates(
      ActivitiesSportsControllerCreateSportsTeam201ResponseBuilder b,
    ),
  ]) = _$ActivitiesSportsControllerCreateSportsTeam201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    ActivitiesSportsControllerCreateSportsTeam201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivitiesSportsControllerCreateSportsTeam201Response>
  get serializer =>
      _$ActivitiesSportsControllerCreateSportsTeam201ResponseSerializer();
}

class _$ActivitiesSportsControllerCreateSportsTeam201ResponseSerializer
    implements
        PrimitiveSerializer<
          ActivitiesSportsControllerCreateSportsTeam201Response
        > {
  @override
  final Iterable<Type> types = const [
    ActivitiesSportsControllerCreateSportsTeam201Response,
    _$ActivitiesSportsControllerCreateSportsTeam201Response,
  ];

  @override
  final String wireName =
      r'ActivitiesSportsControllerCreateSportsTeam201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivitiesSportsControllerCreateSportsTeam201Response object, {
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
      specifiedType: const FullType(ActivitiesSportsTeamViewDto),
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
    ActivitiesSportsControllerCreateSportsTeam201Response object, {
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
    required ActivitiesSportsControllerCreateSportsTeam201ResponseBuilder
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
                    specifiedType: const FullType(ActivitiesSportsTeamViewDto),
                  )
                  as ActivitiesSportsTeamViewDto;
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
  ActivitiesSportsControllerCreateSportsTeam201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        ActivitiesSportsControllerCreateSportsTeam201ResponseBuilder();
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
