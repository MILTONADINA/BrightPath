//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/progression_policy_reference_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'progression_policy_reference_page_dto.g.dart';

/// ProgressionPolicyReferencePageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [nextCursor]
/// * [complete] - True when no further page exists
@BuiltValue()
abstract class ProgressionPolicyReferencePageDto
    implements
        Built<ProgressionPolicyReferencePageDto,
            ProgressionPolicyReferencePageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  ProgressionPolicyReferencePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<ProgressionPolicyReferenceViewDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  num? get nextCursor;

  /// True when no further page exists
  @BuiltValueField(wireName: r'complete')
  bool get complete;

  ProgressionPolicyReferencePageDto._();

  factory ProgressionPolicyReferencePageDto(
          [void updates(ProgressionPolicyReferencePageDtoBuilder b)]) =
      _$ProgressionPolicyReferencePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProgressionPolicyReferencePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProgressionPolicyReferencePageDto> get serializer =>
      _$ProgressionPolicyReferencePageDtoSerializer();
}

class _$ProgressionPolicyReferencePageDtoSerializer
    implements PrimitiveSerializer<ProgressionPolicyReferencePageDto> {
  @override
  final Iterable<Type> types = const [
    ProgressionPolicyReferencePageDto,
    _$ProgressionPolicyReferencePageDto
  ];

  @override
  final String wireName = r'ProgressionPolicyReferencePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProgressionPolicyReferencePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(ProgressionPolicyReferencePageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(
          BuiltList, [FullType(ProgressionPolicyReferenceViewDto)]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(num),
          );
    yield r'complete';
    yield serializers.serialize(
      object.complete,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProgressionPolicyReferencePageDto object, {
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
    required ProgressionPolicyReferencePageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ProgressionPolicyReferencePageDtoPaginationEnum),
          ) as ProgressionPolicyReferencePageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(ProgressionPolicyReferenceViewDto)]),
          ) as BuiltList<ProgressionPolicyReferenceViewDto>;
          result.data.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'complete':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.complete = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProgressionPolicyReferencePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProgressionPolicyReferencePageDtoBuilder();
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

class ProgressionPolicyReferencePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ProgressionPolicyReferencePageDtoPaginationEnum LIVE_KEYSET =
      _$progressionPolicyReferencePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<ProgressionPolicyReferencePageDtoPaginationEnum>
      get serializer =>
          _$progressionPolicyReferencePageDtoPaginationEnumSerializer;

  const ProgressionPolicyReferencePageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<ProgressionPolicyReferencePageDtoPaginationEnum> get values =>
      _$progressionPolicyReferencePageDtoPaginationEnumValues;
  static ProgressionPolicyReferencePageDtoPaginationEnum valueOf(String name) =>
      _$progressionPolicyReferencePageDtoPaginationEnumValueOf(name);
}
