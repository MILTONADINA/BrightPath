//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_linkage_confirm_dto.g.dart';

/// EmploymentLinkageConfirmDto
///
/// Properties:
/// * [intentId]
/// * [expectedVersion] - The version that was read
@BuiltValue()
abstract class EmploymentLinkageConfirmDto
    implements
        Built<EmploymentLinkageConfirmDto, EmploymentLinkageConfirmDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The version that was read
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  EmploymentLinkageConfirmDto._();

  factory EmploymentLinkageConfirmDto(
          [void updates(EmploymentLinkageConfirmDtoBuilder b)]) =
      _$EmploymentLinkageConfirmDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentLinkageConfirmDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentLinkageConfirmDto> get serializer =>
      _$EmploymentLinkageConfirmDtoSerializer();
}

class _$EmploymentLinkageConfirmDtoSerializer
    implements PrimitiveSerializer<EmploymentLinkageConfirmDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentLinkageConfirmDto,
    _$EmploymentLinkageConfirmDto
  ];

  @override
  final String wireName = r'EmploymentLinkageConfirmDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentLinkageConfirmDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentLinkageConfirmDto object, {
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
    required EmploymentLinkageConfirmDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'expected_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.expectedVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmploymentLinkageConfirmDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentLinkageConfirmDtoBuilder();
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
