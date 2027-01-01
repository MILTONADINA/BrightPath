//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/research_decision_choice_list_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_decision_lists_controller_choices200_response.g.dart';

/// UniversityResearchDecisionListsControllerChoices200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class UniversityResearchDecisionListsControllerChoices200Response
    implements
        Built<UniversityResearchDecisionListsControllerChoices200Response,
            UniversityResearchDecisionListsControllerChoices200ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  ResearchDecisionChoiceListView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  UniversityResearchDecisionListsControllerChoices200Response._();

  factory UniversityResearchDecisionListsControllerChoices200Response(
          [void updates(
              UniversityResearchDecisionListsControllerChoices200ResponseBuilder
                  b)]) =
      _$UniversityResearchDecisionListsControllerChoices200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          UniversityResearchDecisionListsControllerChoices200ResponseBuilder
              b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchDecisionListsControllerChoices200Response>
      get serializer =>
          _$UniversityResearchDecisionListsControllerChoices200ResponseSerializer();
}

class _$UniversityResearchDecisionListsControllerChoices200ResponseSerializer
    implements
        PrimitiveSerializer<
            UniversityResearchDecisionListsControllerChoices200Response> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchDecisionListsControllerChoices200Response,
    _$UniversityResearchDecisionListsControllerChoices200Response
  ];

  @override
  final String wireName =
      r'UniversityResearchDecisionListsControllerChoices200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchDecisionListsControllerChoices200Response object, {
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
      specifiedType: const FullType(ResearchDecisionChoiceListView),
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
    UniversityResearchDecisionListsControllerChoices200Response object, {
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
    required UniversityResearchDecisionListsControllerChoices200ResponseBuilder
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
            specifiedType: const FullType(ResearchDecisionChoiceListView),
          ) as ResearchDecisionChoiceListView;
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
  UniversityResearchDecisionListsControllerChoices200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        UniversityResearchDecisionListsControllerChoices200ResponseBuilder();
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
