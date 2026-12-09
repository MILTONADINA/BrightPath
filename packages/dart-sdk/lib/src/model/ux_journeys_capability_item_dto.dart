//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ux_journeys_capability_item_dto.g.dart';

/// UxJourneysCapabilityItemDto
///
/// Properties:
/// * [operationId] - Catalogue operation id
/// * [releaseState]
/// * [reasonCode]
@BuiltValue()
abstract class UxJourneysCapabilityItemDto
    implements
        Built<UxJourneysCapabilityItemDto, UxJourneysCapabilityItemDtoBuilder> {
  /// Catalogue operation id
  @BuiltValueField(wireName: r'operation_id')
  String get operationId;

  @BuiltValueField(wireName: r'release_state')
  UxJourneysCapabilityItemDtoReleaseStateEnum get releaseState;
  // enum releaseStateEnum {  ADMITTED,  };

  @BuiltValueField(wireName: r'reason_code')
  String get reasonCode;

  UxJourneysCapabilityItemDto._();

  factory UxJourneysCapabilityItemDto([
    void updates(UxJourneysCapabilityItemDtoBuilder b),
  ]) = _$UxJourneysCapabilityItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UxJourneysCapabilityItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UxJourneysCapabilityItemDto> get serializer =>
      _$UxJourneysCapabilityItemDtoSerializer();
}

class _$UxJourneysCapabilityItemDtoSerializer
    implements PrimitiveSerializer<UxJourneysCapabilityItemDto> {
  @override
  final Iterable<Type> types = const [
    UxJourneysCapabilityItemDto,
    _$UxJourneysCapabilityItemDto,
  ];

  @override
  final String wireName = r'UxJourneysCapabilityItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UxJourneysCapabilityItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'operation_id';
    yield serializers.serialize(
      object.operationId,
      specifiedType: const FullType(String),
    );
    yield r'release_state';
    yield serializers.serialize(
      object.releaseState,
      specifiedType: const FullType(
        UxJourneysCapabilityItemDtoReleaseStateEnum,
      ),
    );
    yield r'reason_code';
    yield serializers.serialize(
      object.reasonCode,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UxJourneysCapabilityItemDto object, {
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
    required UxJourneysCapabilityItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'operation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.operationId = valueDes;
          break;
        case r'release_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UxJourneysCapabilityItemDtoReleaseStateEnum,
                    ),
                  )
                  as UxJourneysCapabilityItemDtoReleaseStateEnum;
          result.releaseState = valueDes;
          break;
        case r'reason_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasonCode = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UxJourneysCapabilityItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UxJourneysCapabilityItemDtoBuilder();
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

class UxJourneysCapabilityItemDtoReleaseStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ADMITTED')
  static const UxJourneysCapabilityItemDtoReleaseStateEnum ADMITTED =
      _$uxJourneysCapabilityItemDtoReleaseStateEnum_ADMITTED;

  static Serializer<UxJourneysCapabilityItemDtoReleaseStateEnum>
  get serializer => _$uxJourneysCapabilityItemDtoReleaseStateEnumSerializer;

  const UxJourneysCapabilityItemDtoReleaseStateEnum._(String name)
    : super(name);

  static BuiltSet<UxJourneysCapabilityItemDtoReleaseStateEnum> get values =>
      _$uxJourneysCapabilityItemDtoReleaseStateEnumValues;
  static UxJourneysCapabilityItemDtoReleaseStateEnum valueOf(String name) =>
      _$uxJourneysCapabilityItemDtoReleaseStateEnumValueOf(name);
}
