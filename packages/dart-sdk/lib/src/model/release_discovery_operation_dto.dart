//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'release_discovery_operation_dto.g.dart';

/// ReleaseDiscoveryOperationDto
///
/// Properties:
/// * [catalogueOperationId]
/// * [kind]
@BuiltValue()
abstract class ReleaseDiscoveryOperationDto
    implements
        Built<
          ReleaseDiscoveryOperationDto,
          ReleaseDiscoveryOperationDtoBuilder
        > {
  @BuiltValueField(wireName: r'catalogueOperationId')
  String get catalogueOperationId;

  @BuiltValueField(wireName: r'kind')
  ReleaseDiscoveryOperationDtoKindEnum get kind;
  // enum kindEnum {  HTTP_ROUTE,  SCHEDULE,  };

  ReleaseDiscoveryOperationDto._();

  factory ReleaseDiscoveryOperationDto([
    void updates(ReleaseDiscoveryOperationDtoBuilder b),
  ]) = _$ReleaseDiscoveryOperationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReleaseDiscoveryOperationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReleaseDiscoveryOperationDto> get serializer =>
      _$ReleaseDiscoveryOperationDtoSerializer();
}

class _$ReleaseDiscoveryOperationDtoSerializer
    implements PrimitiveSerializer<ReleaseDiscoveryOperationDto> {
  @override
  final Iterable<Type> types = const [
    ReleaseDiscoveryOperationDto,
    _$ReleaseDiscoveryOperationDto,
  ];

  @override
  final String wireName = r'ReleaseDiscoveryOperationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReleaseDiscoveryOperationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'catalogueOperationId';
    yield serializers.serialize(
      object.catalogueOperationId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(ReleaseDiscoveryOperationDtoKindEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReleaseDiscoveryOperationDto object, {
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
    required ReleaseDiscoveryOperationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'catalogueOperationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.catalogueOperationId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ReleaseDiscoveryOperationDtoKindEnum,
                    ),
                  )
                  as ReleaseDiscoveryOperationDtoKindEnum;
          result.kind = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReleaseDiscoveryOperationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReleaseDiscoveryOperationDtoBuilder();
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

class ReleaseDiscoveryOperationDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'HTTP_ROUTE')
  static const ReleaseDiscoveryOperationDtoKindEnum HTTP_ROUTE =
      _$releaseDiscoveryOperationDtoKindEnum_HTTP_ROUTE;
  @BuiltValueEnumConst(wireName: r'SCHEDULE')
  static const ReleaseDiscoveryOperationDtoKindEnum SCHEDULE =
      _$releaseDiscoveryOperationDtoKindEnum_SCHEDULE;

  static Serializer<ReleaseDiscoveryOperationDtoKindEnum> get serializer =>
      _$releaseDiscoveryOperationDtoKindEnumSerializer;

  const ReleaseDiscoveryOperationDtoKindEnum._(String name) : super(name);

  static BuiltSet<ReleaseDiscoveryOperationDtoKindEnum> get values =>
      _$releaseDiscoveryOperationDtoKindEnumValues;
  static ReleaseDiscoveryOperationDtoKindEnum valueOf(String name) =>
      _$releaseDiscoveryOperationDtoKindEnumValueOf(name);
}
