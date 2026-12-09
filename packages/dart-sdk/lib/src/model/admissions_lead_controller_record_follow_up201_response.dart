//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/admissions_lead_follow_up_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_lead_controller_record_follow_up201_response.g.dart';

/// AdmissionsLeadControllerRecordFollowUp201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AdmissionsLeadControllerRecordFollowUp201Response
    implements
        Built<
          AdmissionsLeadControllerRecordFollowUp201Response,
          AdmissionsLeadControllerRecordFollowUp201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AdmissionsLeadFollowUpView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AdmissionsLeadControllerRecordFollowUp201Response._();

  factory AdmissionsLeadControllerRecordFollowUp201Response([
    void updates(AdmissionsLeadControllerRecordFollowUp201ResponseBuilder b),
  ]) = _$AdmissionsLeadControllerRecordFollowUp201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AdmissionsLeadControllerRecordFollowUp201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsLeadControllerRecordFollowUp201Response>
  get serializer =>
      _$AdmissionsLeadControllerRecordFollowUp201ResponseSerializer();
}

class _$AdmissionsLeadControllerRecordFollowUp201ResponseSerializer
    implements
        PrimitiveSerializer<AdmissionsLeadControllerRecordFollowUp201Response> {
  @override
  final Iterable<Type> types = const [
    AdmissionsLeadControllerRecordFollowUp201Response,
    _$AdmissionsLeadControllerRecordFollowUp201Response,
  ];

  @override
  final String wireName = r'AdmissionsLeadControllerRecordFollowUp201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsLeadControllerRecordFollowUp201Response object, {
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
      specifiedType: const FullType(AdmissionsLeadFollowUpView),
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
    AdmissionsLeadControllerRecordFollowUp201Response object, {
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
    required AdmissionsLeadControllerRecordFollowUp201ResponseBuilder result,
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
                    specifiedType: const FullType(AdmissionsLeadFollowUpView),
                  )
                  as AdmissionsLeadFollowUpView;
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
  AdmissionsLeadControllerRecordFollowUp201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsLeadControllerRecordFollowUp201ResponseBuilder();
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
