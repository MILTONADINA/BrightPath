//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'review_approval_dto.g.dart';

/// ReviewApprovalDto
///
/// Properties:
/// * [status]
/// * [rejectionReason] - Reason shown to the requester on rejection.
@BuiltValue()
abstract class ReviewApprovalDto
    implements Built<ReviewApprovalDto, ReviewApprovalDtoBuilder> {
  @BuiltValueField(wireName: r'status')
  ReviewApprovalDtoStatusEnum get status;
  // enum statusEnum {  approved,  rejected,  };

  /// Reason shown to the requester on rejection.
  @BuiltValueField(wireName: r'rejectionReason')
  String? get rejectionReason;

  ReviewApprovalDto._();

  factory ReviewApprovalDto([void updates(ReviewApprovalDtoBuilder b)]) =
      _$ReviewApprovalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReviewApprovalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReviewApprovalDto> get serializer =>
      _$ReviewApprovalDtoSerializer();
}

class _$ReviewApprovalDtoSerializer
    implements PrimitiveSerializer<ReviewApprovalDto> {
  @override
  final Iterable<Type> types = const [ReviewApprovalDto, _$ReviewApprovalDto];

  @override
  final String wireName = r'ReviewApprovalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReviewApprovalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(ReviewApprovalDtoStatusEnum),
    );
    if (object.rejectionReason != null) {
      yield r'rejectionReason';
      yield serializers.serialize(
        object.rejectionReason,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ReviewApprovalDto object, {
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
    required ReviewApprovalDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ReviewApprovalDtoStatusEnum),
                  )
                  as ReviewApprovalDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'rejectionReason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.rejectionReason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReviewApprovalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReviewApprovalDtoBuilder();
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

class ReviewApprovalDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'approved')
  static const ReviewApprovalDtoStatusEnum approved =
      _$reviewApprovalDtoStatusEnum_approved;
  @BuiltValueEnumConst(wireName: r'rejected')
  static const ReviewApprovalDtoStatusEnum rejected =
      _$reviewApprovalDtoStatusEnum_rejected;

  static Serializer<ReviewApprovalDtoStatusEnum> get serializer =>
      _$reviewApprovalDtoStatusEnumSerializer;

  const ReviewApprovalDtoStatusEnum._(String name) : super(name);

  static BuiltSet<ReviewApprovalDtoStatusEnum> get values =>
      _$reviewApprovalDtoStatusEnumValues;
  static ReviewApprovalDtoStatusEnum valueOf(String name) =>
      _$reviewApprovalDtoStatusEnumValueOf(name);
}
