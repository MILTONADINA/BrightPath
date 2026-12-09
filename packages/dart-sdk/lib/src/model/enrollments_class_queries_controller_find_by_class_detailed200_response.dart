//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/enrollment_by_class_detailed_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enrollments_class_queries_controller_find_by_class_detailed200_response.g.dart';

/// EnrollmentsClassQueriesControllerFindByClassDetailed200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class EnrollmentsClassQueriesControllerFindByClassDetailed200Response
    implements
        Built<
          EnrollmentsClassQueriesControllerFindByClassDetailed200Response,
          EnrollmentsClassQueriesControllerFindByClassDetailed200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<EnrollmentByClassDetailedItemDto> get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  EnrollmentsClassQueriesControllerFindByClassDetailed200Response._();

  factory EnrollmentsClassQueriesControllerFindByClassDetailed200Response([
    void updates(
      EnrollmentsClassQueriesControllerFindByClassDetailed200ResponseBuilder b,
    ),
  ]) = _$EnrollmentsClassQueriesControllerFindByClassDetailed200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    EnrollmentsClassQueriesControllerFindByClassDetailed200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    EnrollmentsClassQueriesControllerFindByClassDetailed200Response
  >
  get serializer =>
      _$EnrollmentsClassQueriesControllerFindByClassDetailed200ResponseSerializer();
}

class _$EnrollmentsClassQueriesControllerFindByClassDetailed200ResponseSerializer
    implements
        PrimitiveSerializer<
          EnrollmentsClassQueriesControllerFindByClassDetailed200Response
        > {
  @override
  final Iterable<Type> types = const [
    EnrollmentsClassQueriesControllerFindByClassDetailed200Response,
    _$EnrollmentsClassQueriesControllerFindByClassDetailed200Response,
  ];

  @override
  final String wireName =
      r'EnrollmentsClassQueriesControllerFindByClassDetailed200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrollmentsClassQueriesControllerFindByClassDetailed200Response object, {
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
      specifiedType: const FullType(BuiltList, [
        FullType(EnrollmentByClassDetailedItemDto),
      ]),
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
    EnrollmentsClassQueriesControllerFindByClassDetailed200Response object, {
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
    required EnrollmentsClassQueriesControllerFindByClassDetailed200ResponseBuilder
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
                    specifiedType: const FullType(BuiltList, [
                      FullType(EnrollmentByClassDetailedItemDto),
                    ]),
                  )
                  as BuiltList<EnrollmentByClassDetailedItemDto>;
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
  EnrollmentsClassQueriesControllerFindByClassDetailed200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        EnrollmentsClassQueriesControllerFindByClassDetailed200ResponseBuilder();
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
