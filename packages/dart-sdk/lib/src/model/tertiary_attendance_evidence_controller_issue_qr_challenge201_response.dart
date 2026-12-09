//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/tertiary_attendance_qr_challenge_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_evidence_controller_issue_qr_challenge201_response.g.dart';

/// TertiaryAttendanceEvidenceControllerIssueQrChallenge201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TertiaryAttendanceEvidenceControllerIssueQrChallenge201Response
    implements
        Built<
          TertiaryAttendanceEvidenceControllerIssueQrChallenge201Response,
          TertiaryAttendanceEvidenceControllerIssueQrChallenge201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  TertiaryAttendanceQrChallengeViewDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TertiaryAttendanceEvidenceControllerIssueQrChallenge201Response._();

  factory TertiaryAttendanceEvidenceControllerIssueQrChallenge201Response([
    void updates(
      TertiaryAttendanceEvidenceControllerIssueQrChallenge201ResponseBuilder b,
    ),
  ]) = _$TertiaryAttendanceEvidenceControllerIssueQrChallenge201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TertiaryAttendanceEvidenceControllerIssueQrChallenge201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    TertiaryAttendanceEvidenceControllerIssueQrChallenge201Response
  >
  get serializer =>
      _$TertiaryAttendanceEvidenceControllerIssueQrChallenge201ResponseSerializer();
}

class _$TertiaryAttendanceEvidenceControllerIssueQrChallenge201ResponseSerializer
    implements
        PrimitiveSerializer<
          TertiaryAttendanceEvidenceControllerIssueQrChallenge201Response
        > {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceEvidenceControllerIssueQrChallenge201Response,
    _$TertiaryAttendanceEvidenceControllerIssueQrChallenge201Response,
  ];

  @override
  final String wireName =
      r'TertiaryAttendanceEvidenceControllerIssueQrChallenge201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceEvidenceControllerIssueQrChallenge201Response object, {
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
      specifiedType: const FullType(TertiaryAttendanceQrChallengeViewDto),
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
    TertiaryAttendanceEvidenceControllerIssueQrChallenge201Response object, {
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
    required TertiaryAttendanceEvidenceControllerIssueQrChallenge201ResponseBuilder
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
                      TertiaryAttendanceQrChallengeViewDto,
                    ),
                  )
                  as TertiaryAttendanceQrChallengeViewDto;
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
  TertiaryAttendanceEvidenceControllerIssueQrChallenge201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        TertiaryAttendanceEvidenceControllerIssueQrChallenge201ResponseBuilder();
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
