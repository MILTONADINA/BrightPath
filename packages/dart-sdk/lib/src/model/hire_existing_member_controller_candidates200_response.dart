//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/staff_candidate_page_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'hire_existing_member_controller_candidates200_response.g.dart';

/// HireExistingMemberControllerCandidates200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class HireExistingMemberControllerCandidates200Response
    implements
        Built<HireExistingMemberControllerCandidates200Response,
            HireExistingMemberControllerCandidates200ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  StaffCandidatePageDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  HireExistingMemberControllerCandidates200Response._();

  factory HireExistingMemberControllerCandidates200Response(
          [void updates(
              HireExistingMemberControllerCandidates200ResponseBuilder b)]) =
      _$HireExistingMemberControllerCandidates200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          HireExistingMemberControllerCandidates200ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<HireExistingMemberControllerCandidates200Response>
      get serializer =>
          _$HireExistingMemberControllerCandidates200ResponseSerializer();
}

class _$HireExistingMemberControllerCandidates200ResponseSerializer
    implements
        PrimitiveSerializer<HireExistingMemberControllerCandidates200Response> {
  @override
  final Iterable<Type> types = const [
    HireExistingMemberControllerCandidates200Response,
    _$HireExistingMemberControllerCandidates200Response
  ];

  @override
  final String wireName = r'HireExistingMemberControllerCandidates200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    HireExistingMemberControllerCandidates200Response object, {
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
      specifiedType: const FullType(StaffCandidatePageDto),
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
    HireExistingMemberControllerCandidates200Response object, {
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
    required HireExistingMemberControllerCandidates200ResponseBuilder result,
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
            specifiedType: const FullType(StaffCandidatePageDto),
          ) as StaffCandidatePageDto;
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
  HireExistingMemberControllerCandidates200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = HireExistingMemberControllerCandidates200ResponseBuilder();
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
