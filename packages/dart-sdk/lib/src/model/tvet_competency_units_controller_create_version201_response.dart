//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/tvet_competency_unit_version_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_units_controller_create_version201_response.g.dart';

/// TvetCompetencyUnitsControllerCreateVersion201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TvetCompetencyUnitsControllerCreateVersion201Response
    implements
        Built<
          TvetCompetencyUnitsControllerCreateVersion201Response,
          TvetCompetencyUnitsControllerCreateVersion201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  TvetCompetencyUnitVersionView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TvetCompetencyUnitsControllerCreateVersion201Response._();

  factory TvetCompetencyUnitsControllerCreateVersion201Response([
    void updates(
      TvetCompetencyUnitsControllerCreateVersion201ResponseBuilder b,
    ),
  ]) = _$TvetCompetencyUnitsControllerCreateVersion201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TvetCompetencyUnitsControllerCreateVersion201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyUnitsControllerCreateVersion201Response>
  get serializer =>
      _$TvetCompetencyUnitsControllerCreateVersion201ResponseSerializer();
}

class _$TvetCompetencyUnitsControllerCreateVersion201ResponseSerializer
    implements
        PrimitiveSerializer<
          TvetCompetencyUnitsControllerCreateVersion201Response
        > {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyUnitsControllerCreateVersion201Response,
    _$TvetCompetencyUnitsControllerCreateVersion201Response,
  ];

  @override
  final String wireName =
      r'TvetCompetencyUnitsControllerCreateVersion201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyUnitsControllerCreateVersion201Response object, {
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
      specifiedType: const FullType(TvetCompetencyUnitVersionView),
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
    TvetCompetencyUnitsControllerCreateVersion201Response object, {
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
    required TvetCompetencyUnitsControllerCreateVersion201ResponseBuilder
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
                      TvetCompetencyUnitVersionView,
                    ),
                  )
                  as TvetCompetencyUnitVersionView;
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
  TvetCompetencyUnitsControllerCreateVersion201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        TvetCompetencyUnitsControllerCreateVersion201ResponseBuilder();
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
