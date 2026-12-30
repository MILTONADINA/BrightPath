//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/decision_vocabulary_page.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_decision_vocabulary_controller_list200_response.g.dart';

/// UniversityResearchDecisionVocabularyControllerList200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class UniversityResearchDecisionVocabularyControllerList200Response
    implements
        Built<UniversityResearchDecisionVocabularyControllerList200Response,
            UniversityResearchDecisionVocabularyControllerList200ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  DecisionVocabularyPage get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  UniversityResearchDecisionVocabularyControllerList200Response._();

  factory UniversityResearchDecisionVocabularyControllerList200Response(
          [void updates(
              UniversityResearchDecisionVocabularyControllerList200ResponseBuilder
                  b)]) =
      _$UniversityResearchDecisionVocabularyControllerList200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          UniversityResearchDecisionVocabularyControllerList200ResponseBuilder
              b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
          UniversityResearchDecisionVocabularyControllerList200Response>
      get serializer =>
          _$UniversityResearchDecisionVocabularyControllerList200ResponseSerializer();
}

class _$UniversityResearchDecisionVocabularyControllerList200ResponseSerializer
    implements
        PrimitiveSerializer<
            UniversityResearchDecisionVocabularyControllerList200Response> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchDecisionVocabularyControllerList200Response,
    _$UniversityResearchDecisionVocabularyControllerList200Response
  ];

  @override
  final String wireName =
      r'UniversityResearchDecisionVocabularyControllerList200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchDecisionVocabularyControllerList200Response object, {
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
      specifiedType: const FullType(DecisionVocabularyPage),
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
    UniversityResearchDecisionVocabularyControllerList200Response object, {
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
    required UniversityResearchDecisionVocabularyControllerList200ResponseBuilder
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
            specifiedType: const FullType(DecisionVocabularyPage),
          ) as DecisionVocabularyPage;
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
  UniversityResearchDecisionVocabularyControllerList200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        UniversityResearchDecisionVocabularyControllerList200ResponseBuilder();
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
