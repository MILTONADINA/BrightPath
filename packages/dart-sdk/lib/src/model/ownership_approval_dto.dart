//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ownership_approval_dto.g.dart';

/// OwnershipApprovalDto
///
/// Properties:
/// * [intentId] - Stable operation id (idempotency)
@BuiltValue()
abstract class OwnershipApprovalDto
    implements Built<OwnershipApprovalDto, OwnershipApprovalDtoBuilder> {
  /// Stable operation id (idempotency)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  OwnershipApprovalDto._();

  factory OwnershipApprovalDto([void updates(OwnershipApprovalDtoBuilder b)]) =
      _$OwnershipApprovalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OwnershipApprovalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OwnershipApprovalDto> get serializer =>
      _$OwnershipApprovalDtoSerializer();
}

class _$OwnershipApprovalDtoSerializer
    implements PrimitiveSerializer<OwnershipApprovalDto> {
  @override
  final Iterable<Type> types = const [
    OwnershipApprovalDto,
    _$OwnershipApprovalDto,
  ];

  @override
  final String wireName = r'OwnershipApprovalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OwnershipApprovalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OwnershipApprovalDto object, {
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
    required OwnershipApprovalDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OwnershipApprovalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OwnershipApprovalDtoBuilder();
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
