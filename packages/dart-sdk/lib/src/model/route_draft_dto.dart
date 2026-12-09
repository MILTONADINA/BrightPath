//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/minimum_stop_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'route_draft_dto.g.dart';

/// RouteDraftDto
///
/// Properties:
/// * [routeId]
/// * [state]
/// * [stops]
/// * [learners] - Always empty: a draft reveals no learner
/// * [ridersEnrolled] - Always 0: a draft enrolls no rider
@BuiltValue()
abstract class RouteDraftDto
    implements Built<RouteDraftDto, RouteDraftDtoBuilder> {
  @BuiltValueField(wireName: r'routeId')
  String get routeId;

  @BuiltValueField(wireName: r'state')
  RouteDraftDtoStateEnum get state;
  // enum stateEnum {  draft,  };

  @BuiltValueField(wireName: r'stops')
  BuiltList<MinimumStopDto> get stops;

  /// Always empty: a draft reveals no learner
  @BuiltValueField(wireName: r'learners')
  BuiltList<JsonObject> get learners;

  /// Always 0: a draft enrolls no rider
  @BuiltValueField(wireName: r'ridersEnrolled')
  num get ridersEnrolled;

  RouteDraftDto._();

  factory RouteDraftDto([void updates(RouteDraftDtoBuilder b)]) =
      _$RouteDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RouteDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RouteDraftDto> get serializer =>
      _$RouteDraftDtoSerializer();
}

class _$RouteDraftDtoSerializer implements PrimitiveSerializer<RouteDraftDto> {
  @override
  final Iterable<Type> types = const [RouteDraftDto, _$RouteDraftDto];

  @override
  final String wireName = r'RouteDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RouteDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'routeId';
    yield serializers.serialize(
      object.routeId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(RouteDraftDtoStateEnum),
    );
    yield r'stops';
    yield serializers.serialize(
      object.stops,
      specifiedType: const FullType(BuiltList, [FullType(MinimumStopDto)]),
    );
    yield r'learners';
    yield serializers.serialize(
      object.learners,
      specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
    );
    yield r'ridersEnrolled';
    yield serializers.serialize(
      object.ridersEnrolled,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RouteDraftDto object, {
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
    required RouteDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'routeId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.routeId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(RouteDraftDtoStateEnum),
                  )
                  as RouteDraftDtoStateEnum;
          result.state = valueDes;
          break;
        case r'stops':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(MinimumStopDto),
                    ]),
                  )
                  as BuiltList<MinimumStopDto>;
          result.stops.replace(valueDes);
          break;
        case r'learners':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(JsonObject),
                    ]),
                  )
                  as BuiltList<JsonObject>;
          result.learners.replace(valueDes);
          break;
        case r'ridersEnrolled':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.ridersEnrolled = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RouteDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RouteDraftDtoBuilder();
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

class RouteDraftDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const RouteDraftDtoStateEnum draft = _$routeDraftDtoStateEnum_draft;

  static Serializer<RouteDraftDtoStateEnum> get serializer =>
      _$routeDraftDtoStateEnumSerializer;

  const RouteDraftDtoStateEnum._(String name) : super(name);

  static BuiltSet<RouteDraftDtoStateEnum> get values =>
      _$routeDraftDtoStateEnumValues;
  static RouteDraftDtoStateEnum valueOf(String name) =>
      _$routeDraftDtoStateEnumValueOf(name);
}
