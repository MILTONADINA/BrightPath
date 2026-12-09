//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/finance_quarantine_page_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_quarantine_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_quarantine_page_dto.g.dart';

/// FinanceQuarantinePageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class FinanceQuarantinePageDto
    implements
        Built<FinanceQuarantinePageDto, FinanceQuarantinePageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<FinanceQuarantineRowDto> get data;

  @BuiltValueField(wireName: r'meta')
  FinanceQuarantinePageMetaDto get meta;

  FinanceQuarantinePageDto._();

  factory FinanceQuarantinePageDto([
    void updates(FinanceQuarantinePageDtoBuilder b),
  ]) = _$FinanceQuarantinePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceQuarantinePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceQuarantinePageDto> get serializer =>
      _$FinanceQuarantinePageDtoSerializer();
}

class _$FinanceQuarantinePageDtoSerializer
    implements PrimitiveSerializer<FinanceQuarantinePageDto> {
  @override
  final Iterable<Type> types = const [
    FinanceQuarantinePageDto,
    _$FinanceQuarantinePageDto,
  ];

  @override
  final String wireName = r'FinanceQuarantinePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceQuarantinePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(FinanceQuarantineRowDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(FinanceQuarantinePageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceQuarantinePageDto object, {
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
    required FinanceQuarantinePageDtoBuilder result,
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
                      FullType(FinanceQuarantineRowDto),
                    ]),
                  )
                  as BuiltList<FinanceQuarantineRowDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(FinanceQuarantinePageMetaDto),
                  )
                  as FinanceQuarantinePageMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceQuarantinePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceQuarantinePageDtoBuilder();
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
