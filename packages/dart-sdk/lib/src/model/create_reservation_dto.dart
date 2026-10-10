//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_reservation_dto.g.dart';

/// CreateReservationDto
///
/// Properties:
/// * [intentId] - Client-minted idempotency intent; a retry returns the first effect
/// * [targetKind]
/// * [targetId] - The copy or licence being claimed
/// * [borrowerType] - Borrower for a delegated librarian action; omitted means the verified caller
/// * [borrowerId]
/// * [expiresAt] - When the hold ends (school policy; never defaulted)
/// * [expectedVersion] - Custody version the (possibly offline) claimant saw
@BuiltValue()
abstract class CreateReservationDto
    implements Built<CreateReservationDto, CreateReservationDtoBuilder> {
  /// Client-minted idempotency intent; a retry returns the first effect
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'target_kind')
  CreateReservationDtoTargetKindEnum get targetKind;
  // enum targetKindEnum {  COPY,  LICENCE,  };

  /// The copy or licence being claimed
  @BuiltValueField(wireName: r'target_id')
  String get targetId;

  /// Borrower for a delegated librarian action; omitted means the verified caller
  @BuiltValueField(wireName: r'borrower_type')
  CreateReservationDtoBorrowerTypeEnum? get borrowerType;
  // enum borrowerTypeEnum {  student,  staff,  };

  @BuiltValueField(wireName: r'borrower_id')
  String? get borrowerId;

  /// When the hold ends (school policy; never defaulted)
  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  /// Custody version the (possibly offline) claimant saw
  @BuiltValueField(wireName: r'expected_version')
  num? get expectedVersion;

  CreateReservationDto._();

  factory CreateReservationDto([void updates(CreateReservationDtoBuilder b)]) =
      _$CreateReservationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateReservationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateReservationDto> get serializer =>
      _$CreateReservationDtoSerializer();
}

class _$CreateReservationDtoSerializer
    implements PrimitiveSerializer<CreateReservationDto> {
  @override
  final Iterable<Type> types = const [
    CreateReservationDto,
    _$CreateReservationDto,
  ];

  @override
  final String wireName = r'CreateReservationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateReservationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'target_kind';
    yield serializers.serialize(
      object.targetKind,
      specifiedType: const FullType(CreateReservationDtoTargetKindEnum),
    );
    yield r'target_id';
    yield serializers.serialize(
      object.targetId,
      specifiedType: const FullType(String),
    );
    if (object.borrowerType != null) {
      yield r'borrower_type';
      yield serializers.serialize(
        object.borrowerType,
        specifiedType: const FullType(CreateReservationDtoBorrowerTypeEnum),
      );
    }
    if (object.borrowerId != null) {
      yield r'borrower_id';
      yield serializers.serialize(
        object.borrowerId,
        specifiedType: const FullType(String),
      );
    }
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    if (object.expectedVersion != null) {
      yield r'expected_version';
      yield serializers.serialize(
        object.expectedVersion,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateReservationDto object, {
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
    required CreateReservationDtoBuilder result,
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
        case r'target_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateReservationDtoTargetKindEnum,
                    ),
                  )
                  as CreateReservationDtoTargetKindEnum;
          result.targetKind = valueDes;
          break;
        case r'target_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.targetId = valueDes;
          break;
        case r'borrower_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateReservationDtoBorrowerTypeEnum,
                    ),
                  )
                  as CreateReservationDtoBorrowerTypeEnum;
          result.borrowerType = valueDes;
          break;
        case r'borrower_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.borrowerId = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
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
  CreateReservationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateReservationDtoBuilder();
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

class CreateReservationDtoTargetKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'COPY')
  static const CreateReservationDtoTargetKindEnum COPY =
      _$createReservationDtoTargetKindEnum_COPY;
  @BuiltValueEnumConst(wireName: r'LICENCE')
  static const CreateReservationDtoTargetKindEnum LICENCE =
      _$createReservationDtoTargetKindEnum_LICENCE;

  static Serializer<CreateReservationDtoTargetKindEnum> get serializer =>
      _$createReservationDtoTargetKindEnumSerializer;

  const CreateReservationDtoTargetKindEnum._(String name) : super(name);

  static BuiltSet<CreateReservationDtoTargetKindEnum> get values =>
      _$createReservationDtoTargetKindEnumValues;
  static CreateReservationDtoTargetKindEnum valueOf(String name) =>
      _$createReservationDtoTargetKindEnumValueOf(name);
}

class CreateReservationDtoBorrowerTypeEnum extends EnumClass {
  /// Borrower for a delegated librarian action; omitted means the verified caller
  @BuiltValueEnumConst(wireName: r'student')
  static const CreateReservationDtoBorrowerTypeEnum student =
      _$createReservationDtoBorrowerTypeEnum_student;

  /// Borrower for a delegated librarian action; omitted means the verified caller
  @BuiltValueEnumConst(wireName: r'staff')
  static const CreateReservationDtoBorrowerTypeEnum staff =
      _$createReservationDtoBorrowerTypeEnum_staff;

  static Serializer<CreateReservationDtoBorrowerTypeEnum> get serializer =>
      _$createReservationDtoBorrowerTypeEnumSerializer;

  const CreateReservationDtoBorrowerTypeEnum._(String name) : super(name);

  static BuiltSet<CreateReservationDtoBorrowerTypeEnum> get values =>
      _$createReservationDtoBorrowerTypeEnumValues;
  static CreateReservationDtoBorrowerTypeEnum valueOf(String name) =>
      _$createReservationDtoBorrowerTypeEnumValueOf(name);
}
