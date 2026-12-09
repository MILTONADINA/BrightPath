//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/university_research_ethics_approval_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_ethics_controller_record_approval201_response.g.dart';

/// UniversityResearchEthicsControllerRecordApproval201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class UniversityResearchEthicsControllerRecordApproval201Response
    implements
        Built<
          UniversityResearchEthicsControllerRecordApproval201Response,
          UniversityResearchEthicsControllerRecordApproval201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  UniversityResearchEthicsApprovalView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  UniversityResearchEthicsControllerRecordApproval201Response._();

  factory UniversityResearchEthicsControllerRecordApproval201Response([
    void updates(
      UniversityResearchEthicsControllerRecordApproval201ResponseBuilder b,
    ),
  ]) = _$UniversityResearchEthicsControllerRecordApproval201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    UniversityResearchEthicsControllerRecordApproval201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchEthicsControllerRecordApproval201Response>
  get serializer =>
      _$UniversityResearchEthicsControllerRecordApproval201ResponseSerializer();
}

class _$UniversityResearchEthicsControllerRecordApproval201ResponseSerializer
    implements
        PrimitiveSerializer<
          UniversityResearchEthicsControllerRecordApproval201Response
        > {
  @override
  final Iterable<Type> types = const [
    UniversityResearchEthicsControllerRecordApproval201Response,
    _$UniversityResearchEthicsControllerRecordApproval201Response,
  ];

  @override
  final String wireName =
      r'UniversityResearchEthicsControllerRecordApproval201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchEthicsControllerRecordApproval201Response object, {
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
      specifiedType: const FullType(UniversityResearchEthicsApprovalView),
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
    UniversityResearchEthicsControllerRecordApproval201Response object, {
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
    required UniversityResearchEthicsControllerRecordApproval201ResponseBuilder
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
                      UniversityResearchEthicsApprovalView,
                    ),
                  )
                  as UniversityResearchEthicsApprovalView;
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
  UniversityResearchEthicsControllerRecordApproval201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        UniversityResearchEthicsControllerRecordApproval201ResponseBuilder();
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
