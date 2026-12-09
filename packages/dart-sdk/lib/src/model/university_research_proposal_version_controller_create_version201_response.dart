//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/university_research_proposal_version_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_proposal_version_controller_create_version201_response.g.dart';

/// UniversityResearchProposalVersionControllerCreateVersion201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class UniversityResearchProposalVersionControllerCreateVersion201Response
    implements
        Built<
          UniversityResearchProposalVersionControllerCreateVersion201Response,
          UniversityResearchProposalVersionControllerCreateVersion201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  UniversityResearchProposalVersionView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  UniversityResearchProposalVersionControllerCreateVersion201Response._();

  factory UniversityResearchProposalVersionControllerCreateVersion201Response([
    void updates(
      UniversityResearchProposalVersionControllerCreateVersion201ResponseBuilder
      b,
    ),
  ]) = _$UniversityResearchProposalVersionControllerCreateVersion201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    UniversityResearchProposalVersionControllerCreateVersion201ResponseBuilder
    b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    UniversityResearchProposalVersionControllerCreateVersion201Response
  >
  get serializer =>
      _$UniversityResearchProposalVersionControllerCreateVersion201ResponseSerializer();
}

class _$UniversityResearchProposalVersionControllerCreateVersion201ResponseSerializer
    implements
        PrimitiveSerializer<
          UniversityResearchProposalVersionControllerCreateVersion201Response
        > {
  @override
  final Iterable<Type> types = const [
    UniversityResearchProposalVersionControllerCreateVersion201Response,
    _$UniversityResearchProposalVersionControllerCreateVersion201Response,
  ];

  @override
  final String wireName =
      r'UniversityResearchProposalVersionControllerCreateVersion201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchProposalVersionControllerCreateVersion201Response
    object, {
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
      specifiedType: const FullType(UniversityResearchProposalVersionView),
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
    UniversityResearchProposalVersionControllerCreateVersion201Response
    object, {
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
    required UniversityResearchProposalVersionControllerCreateVersion201ResponseBuilder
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
                      UniversityResearchProposalVersionView,
                    ),
                  )
                  as UniversityResearchProposalVersionView;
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
  UniversityResearchProposalVersionControllerCreateVersion201Response
  deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        UniversityResearchProposalVersionControllerCreateVersion201ResponseBuilder();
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
