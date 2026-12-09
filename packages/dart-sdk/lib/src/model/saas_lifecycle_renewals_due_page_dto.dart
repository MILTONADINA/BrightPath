//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/saas_lifecycle_renewal_due_row_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_lifecycle_renewals_due_page_dto.g.dart';

/// SaasLifecycleRenewalsDuePageDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class SaasLifecycleRenewalsDuePageDto
    implements
        Built<
          SaasLifecycleRenewalsDuePageDto,
          SaasLifecycleRenewalsDuePageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<SaasLifecycleRenewalDueRowDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  SaasLifecycleRenewalsDuePageDto._();

  factory SaasLifecycleRenewalsDuePageDto([
    void updates(SaasLifecycleRenewalsDuePageDtoBuilder b),
  ]) = _$SaasLifecycleRenewalsDuePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaasLifecycleRenewalsDuePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasLifecycleRenewalsDuePageDto> get serializer =>
      _$SaasLifecycleRenewalsDuePageDtoSerializer();
}

class _$SaasLifecycleRenewalsDuePageDtoSerializer
    implements PrimitiveSerializer<SaasLifecycleRenewalsDuePageDto> {
  @override
  final Iterable<Type> types = const [
    SaasLifecycleRenewalsDuePageDto,
    _$SaasLifecycleRenewalsDuePageDto,
  ];

  @override
  final String wireName = r'SaasLifecycleRenewalsDuePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasLifecycleRenewalsDuePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(SaasLifecycleRenewalDueRowDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    SaasLifecycleRenewalsDuePageDto object, {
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
    required SaasLifecycleRenewalsDuePageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(SaasLifecycleRenewalDueRowDto),
                    ]),
                  )
                  as BuiltList<SaasLifecycleRenewalDueRowDto>;
          result.data.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaasLifecycleRenewalsDuePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaasLifecycleRenewalsDuePageDtoBuilder();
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
