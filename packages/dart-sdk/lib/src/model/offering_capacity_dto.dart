//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'offering_capacity_dto.g.dart';

/// OfferingCapacityDto
///
/// Properties:
/// * [physical]
/// * [instructional]
/// * [safety]
/// * [approvedOverride] - Approved seats added on top of instructional capacity; never above physical or safety capacity
@BuiltValue()
abstract class OfferingCapacityDto
    implements Built<OfferingCapacityDto, OfferingCapacityDtoBuilder> {
  @BuiltValueField(wireName: r'physical')
  num get physical;

  @BuiltValueField(wireName: r'instructional')
  num get instructional;

  @BuiltValueField(wireName: r'safety')
  num get safety;

  /// Approved seats added on top of instructional capacity; never above physical or safety capacity
  @BuiltValueField(wireName: r'approved_override')
  num? get approvedOverride;

  OfferingCapacityDto._();

  factory OfferingCapacityDto([void updates(OfferingCapacityDtoBuilder b)]) =
      _$OfferingCapacityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OfferingCapacityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OfferingCapacityDto> get serializer =>
      _$OfferingCapacityDtoSerializer();
}

class _$OfferingCapacityDtoSerializer
    implements PrimitiveSerializer<OfferingCapacityDto> {
  @override
  final Iterable<Type> types = const [
    OfferingCapacityDto,
    _$OfferingCapacityDto,
  ];

  @override
  final String wireName = r'OfferingCapacityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OfferingCapacityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'physical';
    yield serializers.serialize(
      object.physical,
      specifiedType: const FullType(num),
    );
    yield r'instructional';
    yield serializers.serialize(
      object.instructional,
      specifiedType: const FullType(num),
    );
    yield r'safety';
    yield serializers.serialize(
      object.safety,
      specifiedType: const FullType(num),
    );
    if (object.approvedOverride != null) {
      yield r'approved_override';
      yield serializers.serialize(
        object.approvedOverride,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    OfferingCapacityDto object, {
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
    required OfferingCapacityDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'physical':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.physical = valueDes;
          break;
        case r'instructional':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.instructional = valueDes;
          break;
        case r'safety':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.safety = valueDes;
          break;
        case r'approved_override':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.approvedOverride = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OfferingCapacityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OfferingCapacityDtoBuilder();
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
