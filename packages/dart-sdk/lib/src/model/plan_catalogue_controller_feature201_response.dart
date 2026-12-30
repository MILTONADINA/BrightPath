//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/plan_catalogue_entry_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'plan_catalogue_controller_feature201_response.g.dart';

/// PlanCatalogueControllerFeature201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class PlanCatalogueControllerFeature201Response
    implements
        Built<PlanCatalogueControllerFeature201Response,
            PlanCatalogueControllerFeature201ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  PlanCatalogueEntryDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  PlanCatalogueControllerFeature201Response._();

  factory PlanCatalogueControllerFeature201Response(
          [void updates(PlanCatalogueControllerFeature201ResponseBuilder b)]) =
      _$PlanCatalogueControllerFeature201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlanCatalogueControllerFeature201ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlanCatalogueControllerFeature201Response> get serializer =>
      _$PlanCatalogueControllerFeature201ResponseSerializer();
}

class _$PlanCatalogueControllerFeature201ResponseSerializer
    implements PrimitiveSerializer<PlanCatalogueControllerFeature201Response> {
  @override
  final Iterable<Type> types = const [
    PlanCatalogueControllerFeature201Response,
    _$PlanCatalogueControllerFeature201Response
  ];

  @override
  final String wireName = r'PlanCatalogueControllerFeature201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlanCatalogueControllerFeature201Response object, {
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
      specifiedType: const FullType(PlanCatalogueEntryDto),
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
    PlanCatalogueControllerFeature201Response object, {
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
    required PlanCatalogueControllerFeature201ResponseBuilder result,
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
            specifiedType: const FullType(PlanCatalogueEntryDto),
          ) as PlanCatalogueEntryDto;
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
  PlanCatalogueControllerFeature201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlanCatalogueControllerFeature201ResponseBuilder();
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
