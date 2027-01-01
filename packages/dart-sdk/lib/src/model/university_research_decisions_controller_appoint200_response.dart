//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/research_decision_view.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_decisions_controller_appoint200_response.g.dart';

/// UniversityResearchDecisionsControllerAppoint200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class UniversityResearchDecisionsControllerAppoint200Response
    implements
        Built<UniversityResearchDecisionsControllerAppoint200Response,
            UniversityResearchDecisionsControllerAppoint200ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  ResearchDecisionView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  UniversityResearchDecisionsControllerAppoint200Response._();

  factory UniversityResearchDecisionsControllerAppoint200Response(
      [void updates(
          UniversityResearchDecisionsControllerAppoint200ResponseBuilder
              b)]) = _$UniversityResearchDecisionsControllerAppoint200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          UniversityResearchDecisionsControllerAppoint200ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchDecisionsControllerAppoint200Response>
      get serializer =>
          _$UniversityResearchDecisionsControllerAppoint200ResponseSerializer();
}

class _$UniversityResearchDecisionsControllerAppoint200ResponseSerializer
    implements
        PrimitiveSerializer<
            UniversityResearchDecisionsControllerAppoint200Response> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchDecisionsControllerAppoint200Response,
    _$UniversityResearchDecisionsControllerAppoint200Response
  ];

  @override
  final String wireName =
      r'UniversityResearchDecisionsControllerAppoint200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchDecisionsControllerAppoint200Response object, {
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
      specifiedType: const FullType(ResearchDecisionView),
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
    UniversityResearchDecisionsControllerAppoint200Response object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required UniversityResearchDecisionsControllerAppoint200ResponseBuilder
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
            specifiedType: const FullType(ResearchDecisionView),
          ) as ResearchDecisionView;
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
  UniversityResearchDecisionsControllerAppoint200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        UniversityResearchDecisionsControllerAppoint200ResponseBuilder();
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
