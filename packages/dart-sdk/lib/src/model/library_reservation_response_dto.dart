//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_reservation_response_dto.g.dart';

/// LibraryReservationResponseDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [targetKind]
/// * [targetId]
/// * [studentId]
/// * [staffId]
/// * [expiryDate]
/// * [status]
@BuiltValue()
abstract class LibraryReservationResponseDto
    implements
        Built<
          LibraryReservationResponseDto,
          LibraryReservationResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'target_kind')
  LibraryReservationResponseDtoTargetKindEnum get targetKind;
  // enum targetKindEnum {  COPY,  LICENCE,  };

  @BuiltValueField(wireName: r'target_id')
  String get targetId;

  @BuiltValueField(wireName: r'student_id')
  String? get studentId;

  @BuiltValueField(wireName: r'staff_id')
  String? get staffId;

  @BuiltValueField(wireName: r'expiry_date')
  DateTime get expiryDate;

  @BuiltValueField(wireName: r'status')
  LibraryReservationResponseDtoStatusEnum get status;
  // enum statusEnum {  active,  cancelled,  expired,  fulfilled,  };

  LibraryReservationResponseDto._();

  factory LibraryReservationResponseDto([
    void updates(LibraryReservationResponseDtoBuilder b),
  ]) = _$LibraryReservationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryReservationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryReservationResponseDto> get serializer =>
      _$LibraryReservationResponseDtoSerializer();
}

class _$LibraryReservationResponseDtoSerializer
    implements PrimitiveSerializer<LibraryReservationResponseDto> {
  @override
  final Iterable<Type> types = const [
    LibraryReservationResponseDto,
    _$LibraryReservationResponseDto,
  ];

  @override
  final String wireName = r'LibraryReservationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryReservationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'target_kind';
    yield serializers.serialize(
      object.targetKind,
      specifiedType: const FullType(
        LibraryReservationResponseDtoTargetKindEnum,
      ),
    );
    yield r'target_id';
    yield serializers.serialize(
      object.targetId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield object.studentId == null
        ? null
        : serializers.serialize(
            object.studentId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'staff_id';
    yield object.staffId == null
        ? null
        : serializers.serialize(
            object.staffId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'expiry_date';
    yield serializers.serialize(
      object.expiryDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(LibraryReservationResponseDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryReservationResponseDto object, {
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
    required LibraryReservationResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'target_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LibraryReservationResponseDtoTargetKindEnum,
                    ),
                  )
                  as LibraryReservationResponseDtoTargetKindEnum;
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
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.studentId = valueDes;
          break;
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.staffId = valueDes;
          break;
        case r'expiry_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiryDate = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LibraryReservationResponseDtoStatusEnum,
                    ),
                  )
                  as LibraryReservationResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryReservationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryReservationResponseDtoBuilder();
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

class LibraryReservationResponseDtoTargetKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'COPY')
  static const LibraryReservationResponseDtoTargetKindEnum COPY =
      _$libraryReservationResponseDtoTargetKindEnum_COPY;
  @BuiltValueEnumConst(wireName: r'LICENCE')
  static const LibraryReservationResponseDtoTargetKindEnum LICENCE =
      _$libraryReservationResponseDtoTargetKindEnum_LICENCE;

  static Serializer<LibraryReservationResponseDtoTargetKindEnum>
  get serializer => _$libraryReservationResponseDtoTargetKindEnumSerializer;

  const LibraryReservationResponseDtoTargetKindEnum._(String name)
    : super(name);

  static BuiltSet<LibraryReservationResponseDtoTargetKindEnum> get values =>
      _$libraryReservationResponseDtoTargetKindEnumValues;
  static LibraryReservationResponseDtoTargetKindEnum valueOf(String name) =>
      _$libraryReservationResponseDtoTargetKindEnumValueOf(name);
}

class LibraryReservationResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'active')
  static const LibraryReservationResponseDtoStatusEnum active =
      _$libraryReservationResponseDtoStatusEnum_active;
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const LibraryReservationResponseDtoStatusEnum cancelled =
      _$libraryReservationResponseDtoStatusEnum_cancelled;
  @BuiltValueEnumConst(wireName: r'expired')
  static const LibraryReservationResponseDtoStatusEnum expired =
      _$libraryReservationResponseDtoStatusEnum_expired;
  @BuiltValueEnumConst(wireName: r'fulfilled')
  static const LibraryReservationResponseDtoStatusEnum fulfilled =
      _$libraryReservationResponseDtoStatusEnum_fulfilled;

  static Serializer<LibraryReservationResponseDtoStatusEnum> get serializer =>
      _$libraryReservationResponseDtoStatusEnumSerializer;

  const LibraryReservationResponseDtoStatusEnum._(String name) : super(name);

  static BuiltSet<LibraryReservationResponseDtoStatusEnum> get values =>
      _$libraryReservationResponseDtoStatusEnumValues;
  static LibraryReservationResponseDtoStatusEnum valueOf(String name) =>
      _$libraryReservationResponseDtoStatusEnumValueOf(name);
}
