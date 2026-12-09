//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'review_transfer_request_dto.g.dart';

/// ReviewTransferRequestDto
///
/// Properties:
/// * [tenantId] - Tenant that owns the addressed transfer request
/// * [action] - Action to take on the transfer request
/// * [reason] - Reason for the decision
@BuiltValue()
abstract class ReviewTransferRequestDto
    implements
        Built<ReviewTransferRequestDto, ReviewTransferRequestDtoBuilder> {
  /// Tenant that owns the addressed transfer request
  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  /// Action to take on the transfer request
  @BuiltValueField(wireName: r'action')
  ReviewTransferRequestDtoActionEnum get action;
  // enum actionEnum {  approve,  reject,  };

  /// Reason for the decision
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  ReviewTransferRequestDto._();

  factory ReviewTransferRequestDto([
    void updates(ReviewTransferRequestDtoBuilder b),
  ]) = _$ReviewTransferRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReviewTransferRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReviewTransferRequestDto> get serializer =>
      _$ReviewTransferRequestDtoSerializer();
}

class _$ReviewTransferRequestDtoSerializer
    implements PrimitiveSerializer<ReviewTransferRequestDto> {
  @override
  final Iterable<Type> types = const [
    ReviewTransferRequestDto,
    _$ReviewTransferRequestDto,
  ];

  @override
  final String wireName = r'ReviewTransferRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReviewTransferRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(ReviewTransferRequestDtoActionEnum),
    );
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
    ReviewTransferRequestDto object, {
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
    required ReviewTransferRequestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ReviewTransferRequestDtoActionEnum,
                    ),
                  )
                  as ReviewTransferRequestDtoActionEnum;
          result.action = valueDes;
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
  ReviewTransferRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReviewTransferRequestDtoBuilder();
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

class ReviewTransferRequestDtoActionEnum extends EnumClass {
  /// Action to take on the transfer request
  @BuiltValueEnumConst(wireName: r'approve')
  static const ReviewTransferRequestDtoActionEnum approve =
      _$reviewTransferRequestDtoActionEnum_approve;

  /// Action to take on the transfer request
  @BuiltValueEnumConst(wireName: r'reject')
  static const ReviewTransferRequestDtoActionEnum reject =
      _$reviewTransferRequestDtoActionEnum_reject;

  static Serializer<ReviewTransferRequestDtoActionEnum> get serializer =>
      _$reviewTransferRequestDtoActionEnumSerializer;

  const ReviewTransferRequestDtoActionEnum._(String name) : super(name);

  static BuiltSet<ReviewTransferRequestDtoActionEnum> get values =>
      _$reviewTransferRequestDtoActionEnumValues;
  static ReviewTransferRequestDtoActionEnum valueOf(String name) =>
      _$reviewTransferRequestDtoActionEnumValueOf(name);
}
