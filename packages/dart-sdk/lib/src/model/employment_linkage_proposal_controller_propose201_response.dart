//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/employment_linkage_proposal_answer_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_linkage_proposal_controller_propose201_response.g.dart';

/// EmploymentLinkageProposalControllerPropose201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class EmploymentLinkageProposalControllerPropose201Response
    implements
        Built<EmploymentLinkageProposalControllerPropose201Response,
            EmploymentLinkageProposalControllerPropose201ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  EmploymentLinkageProposalAnswerDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  EmploymentLinkageProposalControllerPropose201Response._();

  factory EmploymentLinkageProposalControllerPropose201Response(
      [void updates(
          EmploymentLinkageProposalControllerPropose201ResponseBuilder
              b)]) = _$EmploymentLinkageProposalControllerPropose201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          EmploymentLinkageProposalControllerPropose201ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentLinkageProposalControllerPropose201Response>
      get serializer =>
          _$EmploymentLinkageProposalControllerPropose201ResponseSerializer();
}

class _$EmploymentLinkageProposalControllerPropose201ResponseSerializer
    implements
        PrimitiveSerializer<
            EmploymentLinkageProposalControllerPropose201Response> {
  @override
  final Iterable<Type> types = const [
    EmploymentLinkageProposalControllerPropose201Response,
    _$EmploymentLinkageProposalControllerPropose201Response
  ];

  @override
  final String wireName =
      r'EmploymentLinkageProposalControllerPropose201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentLinkageProposalControllerPropose201Response object, {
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
      specifiedType: const FullType(EmploymentLinkageProposalAnswerDto),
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
    EmploymentLinkageProposalControllerPropose201Response object, {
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
    required EmploymentLinkageProposalControllerPropose201ResponseBuilder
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
            specifiedType: const FullType(EmploymentLinkageProposalAnswerDto),
          ) as EmploymentLinkageProposalAnswerDto;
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
  EmploymentLinkageProposalControllerPropose201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        EmploymentLinkageProposalControllerPropose201ResponseBuilder();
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
