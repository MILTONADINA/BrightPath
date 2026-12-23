//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/academic_resource_booking_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_resource_revalidation_dto.g.dart';

/// AcademicResourceRevalidationDto
///
/// Properties:
/// * [state]
/// * [code]
/// * [asOf] - Recorded instant of the change that bounds the list
/// * [limit]
/// * [hasMore]
/// * [nextCursor] - Present when has_more: the next page
/// * [bookings]
@BuiltValue()
abstract class AcademicResourceRevalidationDto
    implements
        Built<AcademicResourceRevalidationDto,
            AcademicResourceRevalidationDtoBuilder> {
  @BuiltValueField(wireName: r'state')
  AcademicResourceRevalidationDtoStateEnum get state;
  // enum stateEnum {  DETERMINED,  NOT_DETERMINABLE,  };

  @BuiltValueField(wireName: r'code')
  AcademicResourceRevalidationDtoCodeEnum? get code;
  // enum codeEnum {  ACADEMIC_RESOURCE_FACILITY_NOT_LINKED,  };

  /// Recorded instant of the change that bounds the list
  @BuiltValueField(wireName: r'as_of')
  DateTime? get asOf;

  @BuiltValueField(wireName: r'limit')
  int? get limit;

  @BuiltValueField(wireName: r'has_more')
  bool? get hasMore;

  /// Present when has_more: the next page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'bookings')
  BuiltList<AcademicResourceBookingDto>? get bookings;

  AcademicResourceRevalidationDto._();

  factory AcademicResourceRevalidationDto(
          [void updates(AcademicResourceRevalidationDtoBuilder b)]) =
      _$AcademicResourceRevalidationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicResourceRevalidationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicResourceRevalidationDto> get serializer =>
      _$AcademicResourceRevalidationDtoSerializer();
}

class _$AcademicResourceRevalidationDtoSerializer
    implements PrimitiveSerializer<AcademicResourceRevalidationDto> {
  @override
  final Iterable<Type> types = const [
    AcademicResourceRevalidationDto,
    _$AcademicResourceRevalidationDto
  ];

  @override
  final String wireName = r'AcademicResourceRevalidationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicResourceRevalidationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(AcademicResourceRevalidationDtoStateEnum),
    );
    if (object.code != null) {
      yield r'code';
      yield serializers.serialize(
        object.code,
        specifiedType: const FullType(AcademicResourceRevalidationDtoCodeEnum),
      );
    }
    if (object.asOf != null) {
      yield r'as_of';
      yield serializers.serialize(
        object.asOf,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.limit != null) {
      yield r'limit';
      yield serializers.serialize(
        object.limit,
        specifiedType: const FullType(int),
      );
    }
    if (object.hasMore != null) {
      yield r'has_more';
      yield serializers.serialize(
        object.hasMore,
        specifiedType: const FullType(bool),
      );
    }
    if (object.nextCursor != null) {
      yield r'next_cursor';
      yield serializers.serialize(
        object.nextCursor,
        specifiedType: const FullType(String),
      );
    }
    if (object.bookings != null) {
      yield r'bookings';
      yield serializers.serialize(
        object.bookings,
        specifiedType:
            const FullType(BuiltList, [FullType(AcademicResourceBookingDto)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicResourceRevalidationDto object, {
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
    required AcademicResourceRevalidationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(AcademicResourceRevalidationDtoStateEnum),
          ) as AcademicResourceRevalidationDtoStateEnum;
          result.state = valueDes;
          break;
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(AcademicResourceRevalidationDtoCodeEnum),
          ) as AcademicResourceRevalidationDtoCodeEnum;
          result.code = valueDes;
          break;
        case r'as_of':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.asOf = valueDes;
          break;
        case r'limit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.limit = valueDes;
          break;
        case r'has_more':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.hasMore = valueDes;
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.nextCursor = valueDes;
          break;
        case r'bookings':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(AcademicResourceBookingDto)]),
          ) as BuiltList<AcademicResourceBookingDto>;
          result.bookings.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicResourceRevalidationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicResourceRevalidationDtoBuilder();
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

class AcademicResourceRevalidationDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DETERMINED')
  static const AcademicResourceRevalidationDtoStateEnum DETERMINED =
      _$academicResourceRevalidationDtoStateEnum_DETERMINED;
  @BuiltValueEnumConst(wireName: r'NOT_DETERMINABLE')
  static const AcademicResourceRevalidationDtoStateEnum NOT_DETERMINABLE =
      _$academicResourceRevalidationDtoStateEnum_NOT_DETERMINABLE;

  static Serializer<AcademicResourceRevalidationDtoStateEnum> get serializer =>
      _$academicResourceRevalidationDtoStateEnumSerializer;

  const AcademicResourceRevalidationDtoStateEnum._(String name) : super(name);

  static BuiltSet<AcademicResourceRevalidationDtoStateEnum> get values =>
      _$academicResourceRevalidationDtoStateEnumValues;
  static AcademicResourceRevalidationDtoStateEnum valueOf(String name) =>
      _$academicResourceRevalidationDtoStateEnumValueOf(name);
}

class AcademicResourceRevalidationDtoCodeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACADEMIC_RESOURCE_FACILITY_NOT_LINKED')
  static const AcademicResourceRevalidationDtoCodeEnum
      ACADEMIC_RESOURCE_FACILITY_NOT_LINKED =
      _$academicResourceRevalidationDtoCodeEnum_ACADEMIC_RESOURCE_FACILITY_NOT_LINKED;

  static Serializer<AcademicResourceRevalidationDtoCodeEnum> get serializer =>
      _$academicResourceRevalidationDtoCodeEnumSerializer;

  const AcademicResourceRevalidationDtoCodeEnum._(String name) : super(name);

  static BuiltSet<AcademicResourceRevalidationDtoCodeEnum> get values =>
      _$academicResourceRevalidationDtoCodeEnumValues;
  static AcademicResourceRevalidationDtoCodeEnum valueOf(String name) =>
      _$academicResourceRevalidationDtoCodeEnumValueOf(name);
}
