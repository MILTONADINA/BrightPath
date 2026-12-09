//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/employment_appeal_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_appeal_controller_open_appeal201_response.g.dart';

/// EmploymentAppealControllerOpenAppeal201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class EmploymentAppealControllerOpenAppeal201Response
    implements
        Built<
          EmploymentAppealControllerOpenAppeal201Response,
          EmploymentAppealControllerOpenAppeal201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  EmploymentAppealView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  EmploymentAppealControllerOpenAppeal201Response._();

  factory EmploymentAppealControllerOpenAppeal201Response([
    void updates(EmploymentAppealControllerOpenAppeal201ResponseBuilder b),
  ]) = _$EmploymentAppealControllerOpenAppeal201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    EmploymentAppealControllerOpenAppeal201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentAppealControllerOpenAppeal201Response>
  get serializer =>
      _$EmploymentAppealControllerOpenAppeal201ResponseSerializer();
}

class _$EmploymentAppealControllerOpenAppeal201ResponseSerializer
    implements
        PrimitiveSerializer<EmploymentAppealControllerOpenAppeal201Response> {
  @override
  final Iterable<Type> types = const [
    EmploymentAppealControllerOpenAppeal201Response,
    _$EmploymentAppealControllerOpenAppeal201Response,
  ];

  @override
  final String wireName = r'EmploymentAppealControllerOpenAppeal201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentAppealControllerOpenAppeal201Response object, {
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
      specifiedType: const FullType(EmploymentAppealView),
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
    EmploymentAppealControllerOpenAppeal201Response object, {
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
    required EmploymentAppealControllerOpenAppeal201ResponseBuilder result,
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
                    specifiedType: const FullType(EmploymentAppealView),
                  )
                  as EmploymentAppealView;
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
  EmploymentAppealControllerOpenAppeal201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentAppealControllerOpenAppeal201ResponseBuilder();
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
