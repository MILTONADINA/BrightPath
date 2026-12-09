//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'guardian_custody_link_dto.g.dart';

/// GuardianCustodyLinkDto
///
/// Properties:
/// * [relationship]
/// * [canPickup]
/// * [custodyRightsRecorded] - True when custody_rights is recorded; the value is not shown
@BuiltValue()
abstract class GuardianCustodyLinkDto
    implements Built<GuardianCustodyLinkDto, GuardianCustodyLinkDtoBuilder> {
  @BuiltValueField(wireName: r'relationship')
  String get relationship;

  @BuiltValueField(wireName: r'can_pickup')
  bool get canPickup;

  /// True when custody_rights is recorded; the value is not shown
  @BuiltValueField(wireName: r'custody_rights_recorded')
  bool get custodyRightsRecorded;

  GuardianCustodyLinkDto._();

  factory GuardianCustodyLinkDto([
    void updates(GuardianCustodyLinkDtoBuilder b),
  ]) = _$GuardianCustodyLinkDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GuardianCustodyLinkDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GuardianCustodyLinkDto> get serializer =>
      _$GuardianCustodyLinkDtoSerializer();
}

class _$GuardianCustodyLinkDtoSerializer
    implements PrimitiveSerializer<GuardianCustodyLinkDto> {
  @override
  final Iterable<Type> types = const [
    GuardianCustodyLinkDto,
    _$GuardianCustodyLinkDto,
  ];

  @override
  final String wireName = r'GuardianCustodyLinkDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GuardianCustodyLinkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'relationship';
    yield serializers.serialize(
      object.relationship,
      specifiedType: const FullType(String),
    );
    yield r'can_pickup';
    yield serializers.serialize(
      object.canPickup,
      specifiedType: const FullType(bool),
    );
    yield r'custody_rights_recorded';
    yield serializers.serialize(
      object.custodyRightsRecorded,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GuardianCustodyLinkDto object, {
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
    required GuardianCustodyLinkDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'relationship':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.relationship = valueDes;
          break;
        case r'can_pickup':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.canPickup = valueDes;
          break;
        case r'custody_rights_recorded':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.custodyRightsRecorded = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GuardianCustodyLinkDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GuardianCustodyLinkDtoBuilder();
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
