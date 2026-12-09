//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/employment_complaint_supervisor_page_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_complaint_controller_list_for_supervisor200_response.g.dart';

/// EmploymentComplaintControllerListForSupervisor200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class EmploymentComplaintControllerListForSupervisor200Response
    implements
        Built<
          EmploymentComplaintControllerListForSupervisor200Response,
          EmploymentComplaintControllerListForSupervisor200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  EmploymentComplaintSupervisorPageView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  EmploymentComplaintControllerListForSupervisor200Response._();

  factory EmploymentComplaintControllerListForSupervisor200Response([
    void updates(
      EmploymentComplaintControllerListForSupervisor200ResponseBuilder b,
    ),
  ]) = _$EmploymentComplaintControllerListForSupervisor200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    EmploymentComplaintControllerListForSupervisor200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentComplaintControllerListForSupervisor200Response>
  get serializer =>
      _$EmploymentComplaintControllerListForSupervisor200ResponseSerializer();
}

class _$EmploymentComplaintControllerListForSupervisor200ResponseSerializer
    implements
        PrimitiveSerializer<
          EmploymentComplaintControllerListForSupervisor200Response
        > {
  @override
  final Iterable<Type> types = const [
    EmploymentComplaintControllerListForSupervisor200Response,
    _$EmploymentComplaintControllerListForSupervisor200Response,
  ];

  @override
  final String wireName =
      r'EmploymentComplaintControllerListForSupervisor200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentComplaintControllerListForSupervisor200Response object, {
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
      specifiedType: const FullType(EmploymentComplaintSupervisorPageView),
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
    EmploymentComplaintControllerListForSupervisor200Response object, {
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
    required EmploymentComplaintControllerListForSupervisor200ResponseBuilder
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
                      EmploymentComplaintSupervisorPageView,
                    ),
                  )
                  as EmploymentComplaintSupervisorPageView;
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
  EmploymentComplaintControllerListForSupervisor200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        EmploymentComplaintControllerListForSupervisor200ResponseBuilder();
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
