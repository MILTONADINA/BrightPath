//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_upgrade_request_dto.g.dart';

/// CreateUpgradeRequestDto
///
/// Properties:
/// * [requestedTemplateId] - Requested plan template
/// * [currentPlanId] - Current plan instance id
/// * [reason] - Why the tenant wants to upgrade
@BuiltValue()
abstract class CreateUpgradeRequestDto
    implements Built<CreateUpgradeRequestDto, CreateUpgradeRequestDtoBuilder> {
  /// Requested plan template
  @BuiltValueField(wireName: r'requested_template_id')
  String? get requestedTemplateId;

  /// Current plan instance id
  @BuiltValueField(wireName: r'current_plan_id')
  String? get currentPlanId;

  /// Why the tenant wants to upgrade
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  CreateUpgradeRequestDto._();

  factory CreateUpgradeRequestDto([
    void updates(CreateUpgradeRequestDtoBuilder b),
  ]) = _$CreateUpgradeRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateUpgradeRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateUpgradeRequestDto> get serializer =>
      _$CreateUpgradeRequestDtoSerializer();
}

class _$CreateUpgradeRequestDtoSerializer
    implements PrimitiveSerializer<CreateUpgradeRequestDto> {
  @override
  final Iterable<Type> types = const [
    CreateUpgradeRequestDto,
    _$CreateUpgradeRequestDto,
  ];

  @override
  final String wireName = r'CreateUpgradeRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateUpgradeRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.requestedTemplateId != null) {
      yield r'requested_template_id';
      yield serializers.serialize(
        object.requestedTemplateId,
        specifiedType: const FullType(String),
      );
    }
    if (object.currentPlanId != null) {
      yield r'current_plan_id';
      yield serializers.serialize(
        object.currentPlanId,
        specifiedType: const FullType(String),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateUpgradeRequestDto object, {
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
    required CreateUpgradeRequestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'requested_template_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestedTemplateId = valueDes;
          break;
        case r'current_plan_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currentPlanId = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateUpgradeRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateUpgradeRequestDtoBuilder();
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
