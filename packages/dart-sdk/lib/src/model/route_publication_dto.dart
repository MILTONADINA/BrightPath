//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/minimum_stop_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'route_publication_dto.g.dart';

/// RoutePublicationDto
///
/// Properties:
/// * [routeId]
/// * [state]
/// * [version]
/// * [publishedAt]
/// * [stops] - Stops and times only; never a learner or an address
/// * [replayed] - True when the first publication for this intent was returned
@BuiltValue()
abstract class RoutePublicationDto
    implements Built<RoutePublicationDto, RoutePublicationDtoBuilder> {
  @BuiltValueField(wireName: r'routeId')
  String get routeId;

  @BuiltValueField(wireName: r'state')
  RoutePublicationDtoStateEnum get state;
  // enum stateEnum {  published,  };

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'publishedAt')
  DateTime get publishedAt;

  /// Stops and times only; never a learner or an address
  @BuiltValueField(wireName: r'stops')
  BuiltList<MinimumStopDto> get stops;

  /// True when the first publication for this intent was returned
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  RoutePublicationDto._();

  factory RoutePublicationDto([void updates(RoutePublicationDtoBuilder b)]) =
      _$RoutePublicationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RoutePublicationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RoutePublicationDto> get serializer =>
      _$RoutePublicationDtoSerializer();
}

class _$RoutePublicationDtoSerializer
    implements PrimitiveSerializer<RoutePublicationDto> {
  @override
  final Iterable<Type> types = const [
    RoutePublicationDto,
    _$RoutePublicationDto,
  ];

  @override
  final String wireName = r'RoutePublicationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RoutePublicationDto object, {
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
      specifiedType: const FullType(RoutePublicationDtoStateEnum),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'publishedAt';
    yield serializers.serialize(
      object.publishedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'stops';
    yield serializers.serialize(
      object.stops,
      specifiedType: const FullType(BuiltList, [FullType(MinimumStopDto)]),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RoutePublicationDto object, {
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
    required RoutePublicationDtoBuilder result,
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
                    specifiedType: const FullType(RoutePublicationDtoStateEnum),
                  )
                  as RoutePublicationDtoStateEnum;
          result.state = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'publishedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.publishedAt = valueDes;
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
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RoutePublicationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RoutePublicationDtoBuilder();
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

class RoutePublicationDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'published')
  static const RoutePublicationDtoStateEnum published =
      _$routePublicationDtoStateEnum_published;

  static Serializer<RoutePublicationDtoStateEnum> get serializer =>
      _$routePublicationDtoStateEnumSerializer;

  const RoutePublicationDtoStateEnum._(String name) : super(name);

  static BuiltSet<RoutePublicationDtoStateEnum> get values =>
      _$routePublicationDtoStateEnumValues;
  static RoutePublicationDtoStateEnum valueOf(String name) =>
      _$routePublicationDtoStateEnumValueOf(name);
}
