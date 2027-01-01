//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/cancellation_terms_version_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cancellation_terms_version_page_dto.g.dart';

/// CancellationTermsVersionPageDto
///
/// Properties:
/// * [items]
@BuiltValue()
abstract class CancellationTermsVersionPageDto
    implements
        Built<CancellationTermsVersionPageDto,
            CancellationTermsVersionPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<CancellationTermsVersionDto> get items;

  CancellationTermsVersionPageDto._();

  factory CancellationTermsVersionPageDto(
          [void updates(CancellationTermsVersionPageDtoBuilder b)]) =
      _$CancellationTermsVersionPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CancellationTermsVersionPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CancellationTermsVersionPageDto> get serializer =>
      _$CancellationTermsVersionPageDtoSerializer();
}

class _$CancellationTermsVersionPageDtoSerializer
    implements PrimitiveSerializer<CancellationTermsVersionPageDto> {
  @override
  final Iterable<Type> types = const [
    CancellationTermsVersionPageDto,
    _$CancellationTermsVersionPageDto
  ];

  @override
  final String wireName = r'CancellationTermsVersionPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CancellationTermsVersionPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(CancellationTermsVersionDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CancellationTermsVersionPageDto object, {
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
    required CancellationTermsVersionPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(CancellationTermsVersionDto)]),
          ) as BuiltList<CancellationTermsVersionDto>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CancellationTermsVersionPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CancellationTermsVersionPageDtoBuilder();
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
